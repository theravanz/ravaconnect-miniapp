/**
 * Минимальный клиент Platega для создания платежа из мини-приложения.
 * Колбэк Platega по-прежнему принимает сайт (/api/platega/webhook),
 * который активирует подписку в базе бота и продлевает Remnawave.
 */

export type PaymentMethod = 'card' | 'sbp' | 'crypto';

const METHOD_IDS: Record<PaymentMethod, number> = {
	sbp: 2,
	card: 11,
	crypto: 13,
};

export interface PlategaConfig {
	merchantId: string;
	secretKey: string;
	configured: boolean;
	apiUrl: string;
}

function isPlaceholder(value: string): boolean {
	return /^(your[_-]|change[_-]?me|secret[_-]?key$|test[_-]?key$|xxx)/i.test(value);
}

function resolveApiUrl(raw?: string): string {
	const value = (raw ?? '').trim();
	if (!value) return '';
	try {
		const url = new URL(value);
		if (url.pathname.includes('/api/v1/')) {
			url.pathname = '/transaction/process';
			url.search = '';
		} else if (!url.pathname.replace(/\/+$/, '').endsWith('/transaction/process')) {
			url.pathname = `${url.pathname.replace(/\/+$/, '')}/transaction/process`;
		}
		return url.toString();
	} catch {
		return '';
	}
}

export function getPlategaConfig(): PlategaConfig {
	const merchantId = (process.env.PLATEGA_MERCHANT_ID || process.env.MERCHANT_ID || '').trim();
	const secretKey = (process.env.PLATEGA_SECRET_KEY || process.env.SECRET_KEY || '').trim();
	const useSandbox = /^(1|true|yes)$/i.test(process.env.PLATEGA_USE_SANDBOX || '');
	return {
		merchantId,
		secretKey,
		configured: Boolean(
			merchantId && secretKey && !isPlaceholder(merchantId) && !isPlaceholder(secretKey),
		),
		apiUrl: resolveApiUrl(
			useSandbox ? process.env.PLATEGA_SANDBOX_URL : process.env.PLATEGA_API_URL,
		),
	};
}

export class PlategaError extends Error {
	constructor(
		message: string,
		readonly status?: number,
		readonly details?: unknown,
	) {
		super(message);
		this.name = 'PlategaError';
	}
}

export interface CreatePlategaPaymentInput {
	orderId: string;
	amount: number;
	planKey: string;
	/** Описание в платёжном шлюзе; по умолчанию — подписка. */
	description?: string;
	paymentMethod: PaymentMethod;
	returnUrl: string;
	failedUrl: string;
	userId: string;
	userEmail: string;
	userName?: string;
}

export async function createPlategaPayment(
	input: CreatePlategaPaymentInput,
): Promise<{ paymentUrl: string; paymentId: string }> {
	const config = getPlategaConfig();
	if (!config.configured) {
		throw new PlategaError(
			'Оплата временно недоступна. Попробуйте позже.',
		);
	}
	if (!config.apiUrl) {
		throw new PlategaError('PLATEGA_API_URL не задан');
	}

	const payload = {
		paymentMethod: METHOD_IDS[input.paymentMethod] ?? METHOD_IDS.sbp,
		paymentDetails: {
			amount: Math.round(input.amount * 100) / 100,
			currency: 'RUB',
		},
		description: input.description ?? `Подписка RAVACONNECT · ${input.planKey}`,
		return: input.returnUrl,
		failedUrl: input.failedUrl,
		payload: input.orderId,
		orderId: input.orderId,
		metadata: {
			user_email: input.userEmail,
			userId: input.userId,
			...(input.userName ? { userName: input.userName } : {}),
		},
	};

	let response: Response;
	try {
		response = await fetch(config.apiUrl, {
			method: 'POST',
			headers: {
				'X-MerchantId': config.merchantId,
				'X-Secret': config.secretKey,
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(payload),
			cache: 'no-store',
		});
	} catch (error) {
		throw new PlategaError(
			'Не удалось связаться с Platega',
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
			(typeof data.message === 'string' && data.message) ||
			(typeof data.code === 'string' && data.code) ||
			`Platega ответила ${response.status}`;
		throw new PlategaError(message, response.status, data);
	}

	const paymentUrl = firstString(data.redirect, data.url, data.paymentUrl, data.payment_url) ?? '';
	const paymentId = firstString(data.transactionId, data.id, data.paymentId) ?? '';
	if (!paymentUrl) {
		throw new PlategaError('Platega не вернула ссылку на оплату', response.status, data);
	}

	return { paymentUrl, paymentId };
}

function firstString(...values: unknown[]): string | undefined {
	for (const value of values) {
		if (typeof value === 'string' && value.trim()) return value.trim();
	}
	return undefined;
}
