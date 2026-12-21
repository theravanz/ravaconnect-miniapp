/**
 * Кошелёк мини-приложения.
 *
 * Баланс хранится в базе бота (`users.wallet_balance`) и не связан с
 * реферальным балансом. Пополнение идёт через Platega (колбэк на сайте
 * зачисляет деньги), а подписку можно оплатить с кошелька без редиректа
 * на платёжный шлюз.
 */

import {
	botDbEnabled,
	confirmPromo,
	createTopupPayment,
	createWalletSubscription,
	ensureBotUser,
	getPlan,
	InsufficientFundsError,
	markPaymentCreated,
	markPaymentFailed,
	releasePromo,
	reservePromo,
} from './botdb';
import {
	appBaseUrl,
	MAX_TRANSACTION_RUB,
	PurchaseError,
	resolveOrder,
	validateEmail,
	type PurchaseInput,
} from './payments';
import {
	createPayment as createProviderPayment,
	resolveProvider,
} from './payments/service';
import { PaymentProviderError, type PaymentMethod } from './payments/types';
import { provisionPanelUser } from './panel';

const MIN_TOPUP = 100;
const MAX_TOPUP = MAX_TRANSACTION_RUB;

const PLAN_DAYS: Record<string, number> = {
	'1m': 30,
	'3m': 90,
	'6m': 180,
	'12m': 365,
};

export interface WalletTopupResult {
	paymentUrl: string;
	orderId: string;
	amount: number;
	provider: string;
}

/** Создаёт платёж выбранного шлюза на пополнение кошелька. */
export async function createWalletTopup(
	tgId: string,
	username: string | null,
	amountRaw: unknown,
	paymentMethod: PaymentMethod | string,
	emailRaw?: unknown,
	providerRaw?: string,
): Promise<WalletTopupResult> {
	if (!botDbEnabled()) {
		throw new Error('BOT_DATABASE_URL не настроен на сервере мини-приложения');
	}

	const amount = Math.round(Number(amountRaw));
	if (!Number.isFinite(amount) || amount < MIN_TOPUP || amount > MAX_TOPUP) {
		throw new PurchaseError(`Сумма пополнения — от ${MIN_TOPUP} до ${MAX_TOPUP} ₽`);
	}

	const email = validateEmail(emailRaw);
	const provider = await resolveProvider(providerRaw);
	const allowedMethods = provider.methods.length ? provider.methods : ['sbp'];
	const method = allowedMethods.includes(paymentMethod) ? paymentMethod : allowedMethods[0];

	await ensureBotUser(tgId, username);
	const { id, orderId } = await createTopupPayment({
		tgId,
		amount,
		paymentMethod: method,
		provider: provider.id,
	});

	const base = appBaseUrl();

	try {
		const result = await createProviderPayment(provider.id, {
			orderId,
			amount,
			planKey: 'wallet',
			description: 'Пополнение кошелька RAVACONNECT',
			paymentMethod: method,
			returnUrl: `${base}/topup?payment=success&order=${orderId}&type=topup`,
			failedUrl: `${base}/topup?payment=failed&order=${orderId}&type=topup`,
			userId: tgId,
			userEmail: email,
			userName: username ? `@${username}` : undefined,
		});
		await markPaymentCreated(id, provider.id, result.paymentId || null);
		return { paymentUrl: result.paymentUrl, orderId, amount, provider: provider.id };
	} catch (error) {
		await markPaymentFailed(id).catch(() => undefined);
		if (error instanceof PaymentProviderError) throw error;
		throw new PaymentProviderError(
			error instanceof Error ? error.message : 'Не удалось создать платёж',
		);
	}
}

export interface WalletPaymentResult {
	orderId: string;
	amount: number;
	expiresAt: string;
	balance: number;
}

/**
 * Оплата подписки с кошелька: списывает деньги, создаёт подписку и
 * синхронизирует её с Remnawave. Если панель недоступна, подписка всё
 * равно активна в базе бота — панель досоздастся при следующем входе.
 */
export async function payWithWallet(
	tgId: string,
	username: string | null,
	input: PurchaseInput,
): Promise<WalletPaymentResult> {
	if (!botDbEnabled()) {
		throw new Error('BOT_DATABASE_URL не настроен на сервере мини-приложения');
	}

	await ensureBotUser(tgId, username);
	const { resolved, amount, promo, trafficGb, lteGb, unlimited } = await resolveOrder(
		input,
		tgId,
	);

	const plan = await getPlan(resolved.planKey).catch(() => null);
	const days = plan?.days && plan.days > 0 ? plan.days : (PLAN_DAYS[resolved.planKey] ?? 30);

	// Заказ создаётся с известным orderId, чтобы успеть зарезервировать промокод.
	const orderId = crypto.randomUUID();
	if (promo) {
		const reserved = await reservePromo(promo.code, tgId, resolved.planKey, orderId);
		if (!reserved) {
			throw new PurchaseError('Промокод уже использован или закончился');
		}
	}

	let result;
	try {
		result = await createWalletSubscription({
			tgId,
			orderId,
			amount,
			planKey: resolved.planKey,
			planDays: days,
			devices: resolved.devices,
			planId: resolved.planId,
			months: resolved.months,
			trafficGb,
			lteGb,
			promoCode: promo?.code,
			unlimited,
		});
	} catch (error) {
		if (promo) await releasePromo(orderId).catch(() => undefined);
		if (error instanceof InsufficientFundsError) throw error;
		throw error;
	}

	if (promo) await confirmPromo(orderId).catch(() => undefined);

	// В панели один общий лимит: базовый трафик + LTE.
	const totalTrafficGb =
		trafficGb === null ? null : trafficGb !== undefined ? trafficGb + (lteGb ?? 0) : undefined;

	const provisioned = await provisionPanelUser({
		tgId,
		devices: resolved.devices,
		expireAt: result.expiresAt,
		...(totalTrafficGb !== undefined ? { trafficGb: totalTrafficGb } : {}),
	});
	if (!provisioned.ok) {
		console.warn('[wallet] Remnawave provisioning skipped:', provisioned.reason);
	}

	return {
		orderId: result.orderId,
		amount,
		expiresAt: result.expiresAt.toISOString(),
		balance: result.balance,
	};
}
