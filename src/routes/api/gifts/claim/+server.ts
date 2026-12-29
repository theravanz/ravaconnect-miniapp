import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { authenticate, authError } from '$lib/server/auth';
import { claimGift, ensureBotUser } from '$lib/server/botdb';
import { fulfillPayment } from '$lib/server/payments/fulfill';

export const POST: RequestHandler = async ({ request }) => {
	let init;
	try {
		init = authenticate(request);
	} catch (error) {
		return authError(error);
	}
	const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
	const code = typeof body?.code === 'string' ? body.code.trim() : '';
	if (!/^[0-9a-f-]{36}$/i.test(code)) {
		return json({ error: 'Ссылка на подарок недействительна' }, { status: 400 });
	}

	try {
		await ensureBotUser(String(init.user.id), init.user.username ?? null);
		const payment = await claimGift(code, String(init.user.id));
		if (!payment) {
			return json(
				{ error: 'Подарок не найден, ещё не оплачен или уже забран' },
				{ status: 409 },
			);
		}
		await fulfillPayment({
			userId: payment.user_id,
			recipientId: String(init.user.id),
			amount: Number(payment.amount),
			kind: payment.kind,
			orderId: payment.order_id,
			meta: payment.meta,
		});
		return json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
	} catch (error) {
		console.error('[api/gifts/claim] failed:', error);
		return json({ error: 'Не удалось активировать подарок. Попробуйте позже.' }, { status: 502 });
	}
};
