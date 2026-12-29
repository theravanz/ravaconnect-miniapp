/**
 * Покупка подписки из мини-приложения.
 *
 * Сумма считается на сервере по прайсу мини-аппа (тарифы LITE/BASIC/PRO/
 * ULTRA/CUSTOM), а не приходит от клиента. В базу бота пишется платёж с
 * `plan_key` (1m/3m/6m/12m) и `devices`, поэтому колбэк Platega на сайте
 * активирует подписку и продлевает Remnawave без отдельной интеграции.
 */

import {
	DEFAULT_CATALOG,
	customMonthly,
	customRange,
	planPricing,
	type DurationMonths,
	type PlanId,
	type TariffCatalog,
} from '$lib/tariffs';
import {
	botDbEnabled,
	createPayment,
	ensureBotUser,
	getMiniappCatalog,
	getPaymentByOrderId,
	markPaymentCreated,
	markPaymentFailed,
	releasePromo,
	reservePromo,
	validatePromo,
} from './botdb';
import {
	createPayment as createProviderPayment,
	getMaxTransactionRub,
	resolveProvider,
} from './payments/service';
import { PaymentProviderError, type PaymentMethod } from './payments/types';
export { PaymentProviderError };

const PLAN_BY_MONTHS: Record<DurationMonths, string> = {
	1: '1m',
	3: '3m',
	6: '6m',
	12: '12m',
};

/** Ошибка, которую можно показать пользователю как есть. */
export class PurchaseError extends Error {}

/** Максимальная сумма одной транзакции у Platega. */
export const MAX_TRANSACTION_RUB = 10_000;

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

/** Проверяет email, который уйдёт платёжному провайдеру для чека. */
export function validateEmail(raw: unknown): string {
	const email = typeof raw === 'string' ? raw.trim() : '';
	if (!EMAIL_RE.test(email)) {
		throw new PurchaseError('Укажите действующий email для чека');
	}
	return email;
}

export interface PurchaseInput {
	planId: PlanId;
	months: DurationMonths;
	devices?: number;
	trafficIdx?: number;
	lteIdx?: number;
	paymentMethod: PaymentMethod | string;
	/** Платёжный шлюз: platega | rollypay. Без значения — первый активный. */
	provider?: string;
	/** Email для чека — обязателен при оплате через платёжный шлюз. */
	email?: string;
	/** Промокод, если пользователь его ввёл. */
	promo?: string;
	/** Покупка подарка: активация будет выполнена после claim получателем. */
	gift?: boolean;
}

export interface ResolvedPurchase {
	planId: PlanId;
	planKey: string;
	months: DurationMonths;
	monthly: number;
	amount: number;
	devices: number;
	trafficGb: number | null;
	lteGb: number | null;
}

function clampIndex(value: unknown, max: number): number {
	const parsed = Number(value);
	if (!Number.isFinite(parsed)) return 0;
	return Math.min(max, Math.max(0, Math.round(parsed)));
}

export function resolvePurchase(
	input: PurchaseInput,
	catalog: TariffCatalog = DEFAULT_CATALOG,
): ResolvedPurchase {
	const months = ([1, 3, 6, 12] as DurationMonths[]).includes(input.months) ? input.months : 12;
	const planKey = PLAN_BY_MONTHS[months];

	if (!input.planId || !(input.planId in catalog.plans)) {
		if (input.planId !== 'CUSTOM') throw new PurchaseError('Неизвестный тариф');
	}

	if (input.planId === 'CUSTOM') {
		const custom = catalog.custom;
		const trafficIdx = clampIndex(input.trafficIdx, custom.traffic.length - 1);
		const lteIdx = clampIndex(input.lteIdx, custom.lte.length - 1);
		const devices = Math.min(
			custom.deviceMax,
			Math.max(1, Math.round(Number(input.devices) || 1)),
		);
		const monthly = customMonthly(custom, trafficIdx, lteIdx, devices);
		const amount = planPricing(monthly, 'CUSTOM', months, customRange(custom)).total;
		return {
			planId: 'CUSTOM',
			planKey,
			months,
			monthly,
			amount,
			// Панель и бот поддерживают до 10 устройств.
			devices,
			trafficGb: custom.traffic[trafficIdx].gb,
			lteGb: custom.lte[lteIdx].gb,
		};
	}

	const plan = catalog.plans[input.planId];
	const amount = planPricing(plan.monthly, plan.id, months).total;
	return {
		planId: plan.id,
		planKey,
		months,
		monthly: plan.monthly,
		amount,
		devices: plan.devices,
		trafficGb: plan.baseGb,
		lteGb: plan.lteGb,
	};
}

export interface CreatePurchaseResult {
	paymentUrl: string;
	orderId: string;
	amount: number;
	provider: string;
	giftLink?: string;
}

export interface ResolvedOrder {
	resolved: ResolvedPurchase;
	amount: number;
	promo?: { code: string; kind: string; value: number };
	trafficGb: number | null;
	lteGb: number | null;
	unlimited: boolean;
}

/**
 * Считает заказ по актуальному каталогу и проверяет промокод.
 * Общая логика для оплаты через Platega и с кошелька.
 */
export async function resolveOrder(input: PurchaseInput, tgId: string): Promise<ResolvedOrder> {
	// Цены берём из базы бота (miniapp_tariffs), а не из клиента.
	const catalog = await getMiniappCatalog();
	const resolved = resolvePurchase(input, catalog);
	if (!Number.isFinite(resolved.amount) || resolved.amount <= 0) {
		throw new PurchaseError('Некорректная сумма заказа');
	}

	// Промокод проверяем до создания платежа, чтобы не списывать деньги зря.
	let promo: { code: string; kind: string; value: number } | undefined;
	const promoCode = input.promo?.trim();
	if (promoCode) {
		const check = await validatePromo(promoCode, tgId, resolved.planKey);
		if (!check.ok) throw new PurchaseError(check.error ?? 'Промокод не подошёл');
		promo = check.promo;
	}

	// Скидочные промокоды меняют сумму, безлимитный — только лимиты трафика.
	let amount = resolved.amount;
	if (promo?.kind === 'percent') {
		amount = Math.round(amount * (1 - Math.min(100, promo.value) / 100));
	} else if (promo?.kind === 'fixed') {
		amount = Math.max(0, Math.round(amount - promo.value));
	}
	if (!Number.isFinite(amount) || amount <= 0) {
		throw new PurchaseError('Промокод делает сумму некорректной');
	}
	const maxAmount = getMaxTransactionRub();
	if (amount > maxAmount) {
		throw new PurchaseError(
			`Сумма заказа больше ${maxAmount.toLocaleString('ru-RU')} ₽ — уменьшите срок или параметры тарифа`,
		);
	}

	// Безлимитный промокод перекрывает лимиты трафика на купленный период.
	const unlimited = promo?.kind === 'unlimited';
	return {
		resolved,
		amount,
		promo,
		trafficGb: unlimited ? null : resolved.trafficGb,
		lteGb: unlimited ? null : resolved.lteGb,
		unlimited,
	};
}

export function appBaseUrl(): string {
	const raw = (process.env.PUBLIC_APP_URL || process.env.MINIAPP_URL || '').trim();
	if (!raw) throw new Error('PUBLIC_APP_URL не задан');
	return raw.replace(/\/+$/, '');
}

export async function createPurchase(
	tgId: string,
	username: string | null,
	input: PurchaseInput,
): Promise<CreatePurchaseResult> {
	if (!botDbEnabled()) {
		throw new Error('BOT_DATABASE_URL не настроен на сервере мини-приложения');
	}

	const email = validateEmail(input.email);

	// Шлюз проверяется до создания записи в payments.
	const provider = await resolveProvider(input.provider);
	const allowedMethods = provider.methods.length ? provider.methods : ['sbp'];
	const paymentMethod = allowedMethods.includes(input.paymentMethod)
		? input.paymentMethod
		: allowedMethods[0];

	// Цены, скидки и промокод считает общая функция.
	const { resolved, amount, promo, trafficGb, lteGb, unlimited } = await resolveOrder(
		input,
		tgId,
	);

	// Пользователь мог ни разу не открывать бота — платежу нужен users.id.
	await ensureBotUser(tgId, username);

	const { id, orderId } = await createPayment({
		tgId,
		amount,
		planKey: resolved.planKey,
		devices: resolved.devices,
		paymentMethod,
		planId: resolved.planId,
		months: resolved.months,
		trafficGb,
		lteGb,
		promoCode: promo?.code,
		unlimited,
		gift: input.gift === true,
		provider: provider.id,
	});

	if (promo) {
		const reserved = await reservePromo(promo.code, tgId, resolved.planKey, orderId);
		if (!reserved) {
			await markPaymentFailed(id).catch(() => undefined);
			throw new PurchaseError('Промокод уже использован или закончился');
		}
	}

	const base = appBaseUrl();

	try {
		const result = await createProviderPayment(provider.id, {
			orderId,
			amount,
			planKey: resolved.planKey,
			paymentMethod,
			returnUrl: `${base}/?payment=success&order=${orderId}`,
			failedUrl: `${base}/?payment=failed&order=${orderId}`,
			userId: tgId,
			userEmail: email,
			userName: username ? `@${username}` : undefined,
		});
		await markPaymentCreated(id, provider.id, result.paymentId || null);
		const botUsername = (process.env.BOT_USERNAME ?? 'RavaVPN_bot').replace(/^@/, '').trim();
		const giftLink = input.gift && botUsername ? `https://t.me/${botUsername}?start=gift_${orderId}` : undefined;
		return { paymentUrl: result.paymentUrl, orderId, amount, provider: provider.id, ...(giftLink ? { giftLink } : {}) };
	} catch (error) {
		await markPaymentFailed(id).catch(() => undefined);
		if (promo) await releasePromo(orderId).catch(() => undefined);
		if (error instanceof PaymentProviderError) throw error;
		throw new PaymentProviderError(
			error instanceof Error ? error.message : 'Не удалось создать платёж',
		);
	}
}

export interface PurchaseStatus {
	orderId: string;
	status: 'pending' | 'paid' | 'failed';
	amount: number;
}

export async function getPurchaseStatus(
	tgId: string,
	orderId: string,
): Promise<PurchaseStatus | null> {
	const payment = await getPaymentByOrderId(orderId);
	if (!payment || payment.user_id !== tgId) return null;

	const status =
		payment.status === 'paid'
			? 'paid'
			: payment.status === 'failed' || payment.status === 'cancelled'
				? 'failed'
				: 'pending';

	return { orderId, status, amount: Number(payment.amount) };
}
