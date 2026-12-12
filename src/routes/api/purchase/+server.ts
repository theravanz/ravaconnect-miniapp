import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { authenticate, authError } from '$lib/server/auth';
import { createPurchase, PurchaseError, type PurchaseInput } from '$lib/server/payments';
import { PlategaError } from '$lib/server/platega';
import type { DurationMonths, PlanId } from '$lib/tariffs';

const PLAN_IDS: PlanId[] = ['LITE', 'BASIC', 'PRO', 'ULTRA', 'CUSTOM'];
const MONTHS: DurationMonths[] = [1, 3, 6, 12];
const METHODS = ['card', 'sbp', 'crypto'] as const;

export const POST: RequestHandler = async ({ request }) => {
	let init;
	try {
		init = authenticate(request);
	} catch (error) {
		return authError(error);
	}

	const body = (await request.json().catch(() => null)) as Partial<PurchaseInput> | null;
	if (!body) return json({ error: 'Пустой запрос' }, { status: 400 });

	const planId = PLAN_IDS.includes(body.planId as PlanId) ? (body.planId as PlanId) : null;
	const months = MONTHS.includes(Number(body.months) as DurationMonths)
		? (Number(body.months) as DurationMonths)
		: null;
	const paymentMethod = METHODS.includes(body.paymentMethod as (typeof METHODS)[number])
		? (body.paymentMethod as (typeof METHODS)[number])
		: 'sbp';
	const email = typeof body.email === 'string' ? body.email.trim() : '';

	if (!planId) return json({ error: 'Неизвестный тариф' }, { status: 400 });
	if (!months) return json({ error: 'Неизвестная длительность' }, { status: 400 });

	try {
		const result = await createPurchase(String(init.user.id), init.user.username ?? null, {
			planId,
			months,
			devices: Number(body.devices) || undefined,
			trafficIdx: Number(body.trafficIdx) || 0,
			lteIdx: Number(body.lteIdx) || 0,
			paymentMethod,
			email,
			promo: typeof body.promo === 'string' && body.promo.trim() ? body.promo.trim() : undefined,
		});
		return json(result, { headers: { 'cache-control': 'no-store' } });
	} catch (error) {
		console.error('[api/purchase] failed:', error);
		if (error instanceof PurchaseError) {
			return json({ error: error.message }, { status: 400 });
		}
		if (error instanceof PlategaError) {
			const status = error.status === 503 ? 503 : 502;
			return json({ error: error.message }, { status });
		}
		return json({ error: 'Не удалось создать платёж. Попробуйте позже.' }, { status: 502 });
	}
};
