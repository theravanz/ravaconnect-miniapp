import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { authenticate, authError } from '$lib/server/auth';
import { createWalletTopup } from '$lib/server/wallet';
import { PaymentProviderError, PurchaseError } from '$lib/server/payments';
import { isPaymentProviderId } from '$lib/server/payments/service';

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
		provider?: string;
		email?: string;
	} | null;
	if (!body) return json({ error: 'Пустой запрос' }, { status: 400 });

	const paymentMethod =
		typeof body.paymentMethod === 'string' && body.paymentMethod.trim()
			? body.paymentMethod.trim().toLowerCase()
			: 'sbp';
	const provider =
		typeof body.provider === 'string' && body.provider.trim()
			? body.provider.trim().toLowerCase()
			: undefined;
	if (provider && !isPaymentProviderId(provider)) {
		return json({ error: 'Неизвестный платёжный провайдер' }, { status: 400 });
	}

	try {
		const result = await createWalletTopup(
			String(init.user.id),
			init.user.username ?? null,
			body.amount,
			paymentMethod,
			body.email,
			provider,
		);
		return json(result, { headers: { 'cache-control': 'no-store' } });
	} catch (error) {
		console.error('[api/wallet/topup] failed:', error);
		if (error instanceof PurchaseError) {
			return json({ error: error.message }, { status: 400 });
		}
		if (error instanceof PaymentProviderError) {
			const status = error.status === 400 || error.status === 503 ? error.status : 502;
			return json({ error: error.message }, { status });
		}
		return json({ error: 'Не удалось создать платёж. Попробуйте позже.' }, { status: 502 });
	}
};
