import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { authenticate, authError } from '$lib/server/auth';
import { createWalletTopup } from '$lib/server/wallet';
import { PurchaseError } from '$lib/server/payments';
import { PlategaError } from '$lib/server/platega';

const METHODS = ['card', 'sbp', 'crypto'] as const;

export const POST: RequestHandler = async ({ request }) => {
	let init;
	try {
		init = authenticate(request);
	} catch (error) {
		return authError(error);
	}

	const body = (await request.json().catch(() => null)) as {
		amount?: number;
		paymentMethod?: string;
		email?: string;
	} | null;
	if (!body) return json({ error: 'Пустой запрос' }, { status: 400 });

	const paymentMethod = METHODS.includes(body.paymentMethod as (typeof METHODS)[number])
		? (body.paymentMethod as (typeof METHODS)[number])
		: 'sbp';

	try {
		const result = await createWalletTopup(
			String(init.user.id),
			init.user.username ?? null,
			body.amount,
			paymentMethod,
			body.email,
		);
		return json(result, { headers: { 'cache-control': 'no-store' } });
	} catch (error) {
		console.error('[api/wallet/topup] failed:', error);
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
