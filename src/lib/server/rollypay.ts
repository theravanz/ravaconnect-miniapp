/**
 * Настройки Rollypay для мини-приложения.
 *
 * API: https://rollypay.io, создание платежа POST /api/v1/payments.
 * Аутентификация: X-API-Key (api_key кассы) и уникальный X-Nonce (UUID).
 * Подпись вебхука: HMAC-SHA256 от `${timestamp}.${body}` (X-Signature),
 * ключ — signing_secret кассы. Тестовый режим: поле "test": true в запросе.
 */

export interface RollypayConfig {
	/** api_key кассы (X-API-Key). */
	apiKey: string;
	/** signing_secret для проверки подписи вебхуков. */
	signingSecret: string;
	/** UUID кассы (terminal_id, необязателен при аутентификации по API-ключу). */
	terminalId: string;
	configured: boolean;
	sandbox: boolean;
	apiUrl: string;
	webhookUrl: string;
	returnUrl: string;
	methods: string[];
}

function isPlaceholder(value: string): boolean {
	return /^(your[_-]|change[_-]?me|secret[_-]?key$|test[_-]?key$|xxx)/i.test(value);
}

/** Приводит настроенный URL к ручке POST /api/v1/payments. Пусто — не задан. */
export function resolveRollypayApiUrl(raw?: string): string {
	const value = (raw ?? '').trim();
	if (!value) return '';
	try {
		const url = new URL(value);
		const path = url.pathname.replace(/\/+$/, '');
		if (path.endsWith('/api/v1/payments')) {
			url.pathname = path;
		} else if (path.endsWith('/api/v1')) {
			url.pathname = `${path}/payments`;
		} else if (!path) {
			url.pathname = '/api/v1/payments';
		} else {
			url.pathname = `${path}/api/v1/payments`;
		}
		url.search = '';
		return url.toString();
	} catch {
		return '';
	}
}

export function getRollypayConfig(): RollypayConfig {
	const apiKey = (process.env.ROLLYPAY_SECRET_KEY ?? '').trim();
	const signingSecret = (process.env.ROLLYPAY_WEBHOOK_SECRET ?? '').trim();
	const terminalId = (process.env.ROLLYPAY_MERCHANT_ID ?? '').trim();
	const sandbox = /^(1|true|yes)$/i.test(process.env.ROLLYPAY_USE_SANDBOX || '');
	const apiUrl = resolveRollypayApiUrl(process.env.ROLLYPAY_API_URL);
	const methods = (process.env.ROLLYPAY_METHODS ?? 'sbp,card')
		.split(',')
		.map((item) => item.trim().toLowerCase())
		.filter(Boolean);

	return {
		apiKey,
		signingSecret,
		terminalId,
		configured: Boolean(
			apiKey && signingSecret && apiUrl && !isPlaceholder(apiKey) && !isPlaceholder(signingSecret),
		),
		sandbox,
		apiUrl,
		webhookUrl: (process.env.ROLLYPAY_WEBHOOK_URL ?? '').trim(),
		returnUrl: (process.env.ROLLYPAY_RETURN_URL ?? '').trim(),
		methods,
	};
}

/** Публичный URL списка платёжных провайдеров и способов. */
export function paymentMethodsUrl(): string {
	const explicit = (process.env.PAYMENT_METHODS_URL ?? '').trim();
	if (explicit) return explicit;
	const app = (process.env.PUBLIC_APP_URL || process.env.MINIAPP_URL || '').trim();
	if (!app) throw new Error('PUBLIC_APP_URL не задан');
	return `${app.replace(/\/+$/, '')}/api/payments/methods`;
}
