import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { botDbEnabled } from '$lib/server/botdb';
import { getRollypayConfig } from '$lib/server/rollypay';
import { verifyRollypaySignature } from '$lib/server/payments/providers/rollypay';
import {
	findRollypayPayment,
	markPaymentPaid,
	markRollypayPaymentFailed,
	setPromoStatus,
} from '$lib/server/botdb';
import { fulfillPayment } from '$lib/server/payments/fulfill';

/**
 * Колбэк Rollypay (https://docs.rollypay.io/api/callbacks).
 *
 * Заголовки: X-Signature (HMAC-SHA256 hex), X-Timestamp (unix).
 * Подпись считается от строки `${timestamp}.${rawBody}` ключом signing_secret.
 * Тело: event_type, payment_id, order_id, status, amount, currency, test.
 */
export const POST: RequestHandler = async ({ request }) => {
	try {
		const config = getRollypayConfig();
		if (!config.configured) {
			return json({ error: 'Rollypay не настроена' }, { status: 503 });
		}

		if (!botDbEnabled()) {
			return json({ error: 'BOT_DATABASE_URL не настроен' }, { status: 503 });
		}

		// Подпись проверяем по сырому телу ДО JSON.parse.
		const rawBody = await request.text();
		const valid = verifyRollypaySignature(
			rawBody,
			request.headers.get('x-timestamp'),
			request.headers.get('x-signature'),
			config.signingSecret,
		);
		if (!valid) {
			return json({ error: 'Invalid signature' }, { status: 401 });
		}

		let body: Record<string, unknown> = {};
		try {
			body = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
		} catch {
			return json({ error: 'Bad payload' }, { status: 400 });
		}

		const paymentId = str(body.payment_id) || null;
		const orderId = str(body.order_id) || null;
		const status = (str(body.status) || '').toLowerCase();
		const eventType = (str(body.event_type) || '').toLowerCase();

		if (!paymentId && !orderId) {
			return json({ error: 'Bad payload' }, { status: 400 });
		}

		const payment = await findRollypayPayment(orderId, paymentId);
		if (!payment) {
			console.warn('[rollypay webhook] payment not found', { orderId, paymentId, status });
			// Отвечаем 200, чтобы Rollypay не ретраила бесконечно неизвестный платёж.
			return json({ status: 'ok' });
		}

		const isPaid = status === 'paid' || eventType === 'payment.paid';
		const isFailed =
			['canceled', 'expired', 'chargeback', 'refunded', 'failed'].includes(status) ||
			[
				'payment.canceled',
				'payment.expired',
				'payment.chargeback',
				'payment.refunded',
				'payment.failed',
			].includes(eventType);

		if (isPaid) {
			// Атомарно: повторный/параллельный колбэк не должен выдать товар дважды.
			const updated = await markPaymentPaid(payment.id, paymentId);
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

		if (isFailed) {
			// Поздний исход (refunded/chargeback) тоже переводит платёж в failed.
			await markRollypayPaymentFailed(payment.id, paymentId);
			await setPromoStatus(payment.order_id ?? orderId, 'failed');
			return json({ status: 'ok' });
		}

		// processing / underpaid / created и прочие промежуточные события — ничего не делаем.
		return json({ status: 'ok' });
	} catch (error) {
		console.error('[rollypay webhook] failed:', error);
		return json({ error: 'Internal error' }, { status: 500 });
	}
};

function str(value: unknown) {
	return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}
