/**
 * Выдача оплаченного товара по платежу из базы бота:
 * пополнение кошелька или подписка (с провижинингом в Remnawave).
 * Идемпотентность обеспечивает вызывающий код (атомарный переход в paid).
 */

import {
	createPaidSubscription,
	creditWallet,
	getMiniappCatalog,
	getPlan,
	setPromoStatus,
} from '../botdb';
import { provisionPanelUser } from '../panel';

const PLAN_DAYS: Record<string, number> = {
	'1m': 30,
	'3m': 90,
	'6m': 180,
	'12m': 365,
};

function clampDevices(devices: number): number {
	return Math.min(10, Math.max(1, Math.round(Number(devices) || 1)));
}

export interface FulfillPaymentInput {
	userId: string;
	amount: number;
	kind: string;
	orderId: string | null;
	meta: string | null;
	/** Telegram ID получателя, когда подарок забирают по ссылке. */
	recipientId?: string;
}

function parseGb(value: unknown): number | null | undefined {
	if (value === null) return null;
	if (value === undefined) return undefined;
	const parsed = Number(value);
	return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

interface TariffDefaults {
	baseGb: number | null;
	lteGb: number | null;
	devices: number;
	servers: number;
}

/**
 * Параметры тарифа из заказа (`plan_id`) — те же, что бот пишет в meta
 * платежа: base/traffic, lte, устройства и число серверов. Нужны, если
 * платёж создан ботом и часть полей в meta отсутствует.
 */
async function resolveTariffDefaults(planId: string | undefined): Promise<TariffDefaults | null> {
	if (!planId) return null;
	const catalog = await getMiniappCatalog().catch((error) => {
		console.warn('[fulfill] tariff catalog unavailable:', (error as Error).message);
		return null;
	});
	if (!catalog) return null;

	if (planId === 'CUSTOM') {
		return {
			baseGb: catalog.custom.traffic[0]?.gb ?? null,
			lteGb: catalog.custom.lte[0]?.gb ?? null,
			devices: 1,
			servers: catalog.custom.servers,
		};
	}

	if (planId in catalog.plans) {
		const plan = catalog.plans[planId as keyof typeof catalog.plans];
		return {
			baseGb: plan.baseGb,
			lteGb: plan.lteGb,
			devices: plan.devices,
			servers: plan.servers,
		};
	}

	return null;
}

export async function fulfillPayment(payment: FulfillPaymentInput): Promise<void> {
	if (payment.kind === 'topup') {
		await creditWallet(payment.userId, payment.amount);
		return;
	}

	await setPromoStatus(payment.orderId, 'paid');

	let planKey = '1m';
	let planId: string | undefined;
	let devices: number | undefined;
	let trafficGb: number | null | undefined;
	let lteGb: number | null | undefined;
	let unlimited = false;
	try {
		const meta = payment.meta
			? (JSON.parse(payment.meta) as {
					plan_key?: string;
					plan_id?: string;
					devices?: number;
					traffic_gb?: number | null;
					lte_gb?: number | null;
					unlimited?: boolean;
					gift?: boolean;
				})
			: {};
		if (meta.plan_key) planKey = meta.plan_key;
		if (typeof meta.plan_id === 'string' && meta.plan_id.trim()) planId = meta.plan_id.trim();
		if (meta.devices !== undefined) {
			const value = Number(meta.devices);
			if (Number.isFinite(value) && value >= 1) devices = clampDevices(value);
		}
		trafficGb = parseGb(meta.traffic_gb);
		lteGb = parseGb(meta.lte_gb);
		if (meta.unlimited === true) unlimited = true;
		if (meta.gift === true && !payment.recipientId) return;
	} catch {
		// оставляем план по умолчанию
	}

	const tariff = await resolveTariffDefaults(planId);

	// Как в боте: безлимитный промокод ставит traffic_gb и lte_gb в null.
	if (unlimited) {
		trafficGb = null;
		lteGb = null;
	}
	if (devices === undefined) devices = tariff ? clampDevices(tariff.devices) : 3;
	if (trafficGb === undefined && tariff) trafficGb = tariff.baseGb;
	if (lteGb === undefined && tariff) lteGb = tariff.lteGb;

	const plan = await getPlan(planKey).catch(() => null);
	if (!plan) {
		console.warn('[fulfill] plan not found:', planKey);
		return;
	}
	const days = plan.days && plan.days > 0 ? plan.days : (PLAN_DAYS[planKey] ?? 30);

	const userId = payment.recipientId ?? payment.userId;
	const expiresAt = await createPaidSubscription(userId, planKey, devices, days);

	// В панели один общий лимит: базовый трафик + LTE.
	const totalTrafficGb =
		trafficGb === null ? null : trafficGb !== undefined ? trafficGb + (lteGb ?? 0) : undefined;
	// LTE-сквад выдаём, только если в тарифе реально есть выделенный канал.
	const lteEnabled = lteGb != null && lteGb > 0;

	const provisioned = await provisionPanelUser({
		tgId: userId,
		devices,
		expireAt: expiresAt,
		lte: lteEnabled,
		...(tariff ? { servers: tariff.servers } : {}),
		...(planId ? { planId } : {}),
		...(totalTrafficGb !== undefined ? { trafficGb: totalTrafficGb } : {}),
	});
	if (!provisioned.ok) {
		console.warn('[fulfill] Remnawave provisioning skipped:', provisioned.reason);
	}
}
