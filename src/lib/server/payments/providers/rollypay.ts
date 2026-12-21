/**
 * Адаптер Rollypay для общего сервиса оплаты мини-приложения.
 *
 * API: https://docs.rollypay.io/api/payments
 * Создание платежа: POST /api/v1/payments
 * Заголовки: X-API-Key (api_key кассы), X-Nonce (уникальный UUID).
 * Ответ: pay_url, payment_id.
 */

import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { getRollypayConfig } from '../../rollypay';
import {
	PaymentProviderError,
	type CreatePaymentInput,
	type CreatePaymentResult,
	type PaymentProvider,
} from '../types';

/** HMAC-SHA256 от строки `${timestamp}.${rawBody}` ключом signing_secret. */
export function verifyRollypaySignature(
	rawBody: string,
	timestamp: string | null | undefined,
	signature: string | null | undefined,
	signingSecret: string,
): boolean {
	if (!signingSecret || !timestamp || !signature) return false;
	const expected = createHmac('sha256', signingSecret)
		.update(`${timestamp}.${rawBody}`)
		.digest('hex');
	const a = Buffer.from(expected);
	const b = Buffer.from(signature.trim().toLowerCase());
	if (a.length !== b.length) return false;
	return timingSafeEqual(a, b);
}

function firstString(...values: unknown[]): string | undefined {
	for (const value of values) {
		if (typeof value === 'string' && value.trim()) return value.trim();
	}
	return undefined;
}

export async function createRollypayPayment(input: CreatePaymentInput): Promise<{
	paymentUrl: string;
	paymentId: string;
}> {
	const config = getRollypayConfig();
	if (!config.configured) {
		throw new PaymentProviderError('Оплата временно недоступна. Попробуйте позже.', 503);
	}
	if (!config.apiUrl) {
		throw new PaymentProviderError('ROLLYPAY_API_URL не задан', 503);
	}

	const limit = Number((process.env.ROLLYPAY_MAX_TRANSACTION_RUB ?? '').trim());
	if (Number.isFinite(limit) && limit > 0 && input.amount > limit) {
		throw new PaymentProviderError(
			`Сумма одной транзакции не может превышать ${limit.toLocaleString('ru-RU')} ₽`,
			400,
		);
	}

	const allowed = config.methods.length ? config.methods : ['sbp'];
	const method = allowed.includes(input.paymentMethod) ? input.paymentMethod : allowed[0];

	const payload: Record<string, unknown> = {
		amount: (Math.round(input.amount * 100) / 100).toFixed(2),
		payment_currency: 'RUB',
		payment_method: method,
		order_id: input.orderId,
		description: input.description ?? `Подписка RAVACONNECT · ${input.planKey}`,
		customer_id: input.userId,
		metadata: {
			user_email: input.userEmail,
			userId: input.userId,
			...(input.userName ? { userName: input.userName } : {}),
			...(input.planKey ? { plan_key: input.planKey } : {}),
		},
	};
	if (input.returnUrl) payload.success_redirect_url = input.returnUrl;
	if (input.failedUrl || input.returnUrl) {
		payload.fail_redirect_url = input.failedUrl || input.returnUrl;
	}
	if (config.terminalId) payload.terminal_id = config.terminalId;
	if (config.sandbox) payload.test = true;

	let response: Response;
	try {
		response = await fetch(config.apiUrl, {
			method: 'POST',
			headers: {
				'X-API-Key': config.apiKey,
				'X-Nonce': randomUUID(),
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(payload),
			cache: 'no-store',
		});
	} catch (error) {
		throw new PaymentProviderError(
			'Не удалось связаться с Rollypay',
			undefined,
			error instanceof Error ? error.message : error,
		);
	}

	const text = await response.text();
	let data: Record<string, unknown> = {};
	try {
		data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
	} catch {
		data = { raw: text };
	}

	if (!response.ok) {
		const message =
			firstString(data.error, data.message, data.detail) ||
			`Rollypay ответила ${response.status}`;
		throw new PaymentProviderError(message, response.status, data);
	}

	const paymentUrl = firstString(data.pay_url) || '';
	const paymentId = firstString(data.payment_id) || '';
	if (!paymentUrl) {
		throw new PaymentProviderError(
			'Rollypay не вернула ссылку на оплату',
			response.status,
			data,
		);
	}
	return { paymentUrl, paymentId };
}

export const rollypayProvider: PaymentProvider = {
	id: 'rollypay',
	title: 'Rollypay',
	get methods() {
		const methods = getRollypayConfig().methods;
		return methods.length ? methods : ['sbp'];
	},
	requiresEmail: true,

	isConfigured() {
		return getRollypayConfig().configured;
	},

	async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
		const result = await createRollypayPayment(input);
		return { ...result, provider: 'rollypay' };
	},
};
