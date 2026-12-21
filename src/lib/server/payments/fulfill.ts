/**
 * Выдача оплаченного товара по платежу из базы бота:
 * пополнение кошелька или подписка (с провижинингом в Remnawave).
 * Идемпотентность обеспечивает вызывающий код (атомарный переход в paid).
 */

import {
	createPaidSubscription,
	creditWallet,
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
}

export async function fulfillPayment(payment: FulfillPaymentInput): Promise<void> {
	if (payment.kind === 'topup') {
		await creditWallet(payment.userId, payment.amount);
		return;
	}

	await setPromoStatus(payment.orderId, 'paid');

	let planKey = '1m';
	let devices = 1;
	let trafficGb: number | null | undefined;
	let lteGb: number | null | undefined;
	try {
		const meta = payment.meta
			? (JSON.parse(payment.meta) as {
					plan_key?: string;
					devices?: number;
					traffic_gb?: number | null;
					lte_gb?: number | null;
				})
			: {};
		if (meta.plan_key) planKey = meta.plan_key;
		if (meta.devices) devices = clampDevices(Number(meta.devices));
		if (meta.traffic_gb === null) trafficGb = null;
		else if (meta.traffic_gb !== undefined) {
			const value = Number(meta.traffic_gb);
			if (Number.isFinite(value) && value >= 0) trafficGb = value;
		}
		if (meta.lte_gb === null) lteGb = null;
		else if (meta.lte_gb !== undefined) {
			const value = Number(meta.lte_gb);
			if (Number.isFinite(value) && value >= 0) lteGb = value;
		}
	} catch {
		// оставляем план по умолчанию
	}

	const plan = await getPlan(planKey).catch(() => null);
	if (!plan) {
		console.warn('[fulfill] plan not found:', planKey);
		return;
	}
	const days = plan.days && plan.days > 0 ? plan.days : (PLAN_DAYS[planKey] ?? 30);

	const expiresAt = await createPaidSubscription(payment.userId, planKey, devices, days);

	// В панели один общий лимит: базовый трафик + LTE.
	const totalTrafficGb =
		trafficGb === null ? null : trafficGb !== undefined ? trafficGb + (lteGb ?? 0) : undefined;

	const provisioned = await provisionPanelUser({
		tgId: payment.userId,
		devices,
		expireAt: expiresAt,
		...(totalTrafficGb !== undefined ? { trafficGb: totalTrafficGb } : {}),
	});
	if (!provisioned.ok) {
		console.warn('[fulfill] Remnawave provisioning skipped:', provisioned.reason);
	}
}
