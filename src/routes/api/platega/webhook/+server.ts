import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { botDbEnabled } from '$lib/server/botdb';
import { getPlategaConfig } from '$lib/server/platega';
import {
	findPlategaPayment,
	markPlategaPaymentFailed,
	markPlategaPaymentPaid,
	setPromoStatus,
} from '$lib/server/botdb';
import { fulfillPayment } from '$lib/server/payments/fulfill';

/**
 * Колбэк Platega.
 *
 * URL указывается в личном кабинете Platega: Настройки → Callback URLs
 * (https://app.ravaconnect.space/api/platega/webhook).
 * Авторизация: заголовки X-MerchantId / X-Secret.
 * Поля тела — camelCase, статусы: CONFIRMED / CANCELED / CHARGEBACKED / ...
 * Платёж ищем по `payload` (мы передаём туда orderId) или по `id` (plategaId).
 */
export const POST: RequestHandler = async ({ request }) => {
	try {
		const config = getPlategaConfig();
		if (!config.configured) {
			return json({ error: 'Platega не настроена' }, { status: 503 });
		}

		if (!botDbEnabled()) {
			return json({ error: 'BOT_DATABASE_URL не настроен' }, { status: 503 });
		}

		const merchantId = request.headers.get('x-merchantid');
		const secret = request.headers.get('x-secret');
		if (merchantId !== config.merchantId || secret !== config.secretKey) {
			return json({ error: 'Unauthorized' }, { status: 401 });
		}

		const rawBody = await request.text();
		let body: Record<string, unknown> = {};
		try {
			body = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
		} catch {
			return json({ error: 'Bad payload' }, { status: 400 });
		}

		const transactionId =
			str(body.id) || str(body.transactionId) || str(body.paymentId) || null;
		const orderId =
			str(body.payload) || str(body.orderId) || str(body.order_id) || null;
		const rawStatus = (str(body.status) || '').toUpperCase();

		if (!transactionId && !orderId) {
			return json({ error: 'Bad payload' }, { status: 400 });
		}

		const payment = await findPlategaPayment(orderId, transactionId);
		if (!payment) {
			console.warn('[platega webhook] payment not found', { orderId, transactionId, rawStatus });
			// Отвечаем 200, чтобы Platega не ретраила бесконечно неизвестный платёж.
			return json({ status: 'ok' });
		}

		if (rawStatus === 'CONFIRMED' || rawStatus === 'PAID' || rawStatus === 'SUCCESS') {
			// Атомарно: повторный/параллельный колбэк не должен выдать товар дважды.
			const updated = await markPlategaPaymentPaid(payment.id, transactionId);
			if (updated) {
				await fulfillPayment({
					userId: payment.user_id,
					amount: Number(payment.amount),
					kind: payment.kind,
					orderId: payment.order_id ?? orderId,
					meta: payment.meta,
				});
			}
			return json({ status: 'ok' });
		}

		if (['CANCELED', 'FAILED', 'EXPIRED', 'CHARGEBACKED'].includes(rawStatus)) {
			await markPlategaPaymentFailed(payment.id, transactionId);
			await setPromoStatus(payment.order_id ?? orderId, 'failed');
		}

		return json({ status: 'ok' });
	} catch (error) {
		console.error('[platega webhook] failed:', error);
		return json({ error: 'Internal error' }, { status: 500 });
	}
};

function str(value: unknown) {
	return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}
