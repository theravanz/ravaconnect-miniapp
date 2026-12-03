/**
 * Проверка подписи Telegram WebApp initData.
 *
 * Алгоритм из документации Telegram:
 *   secret = HMAC-SHA256("WebAppData", bot_token)
 *   hash   = HMAC-SHA256(secret, data_check_string)
 * где data_check_string — все пары key=value (кроме hash), отсортированные
 * по ключу и склеенные через "\n".
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export interface TelegramUser {
	id: number;
	first_name: string;
	last_name?: string;
	username?: string;
	photo_url?: string;
	language_code?: string;
}

export interface ParsedInitData {
	user: TelegramUser;
	authDate: Date;
	startParam: string | null;
	queryId: string | null;
}

export class InitDataError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'InitDataError';
	}
}

const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function safeEqualHex(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	try {
		return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
	} catch {
		return false;
	}
}

export function parseInitData(raw: string, botToken: string): ParsedInitData {
	if (!raw) throw new InitDataError('initData пустой');
	if (!botToken) throw new InitDataError('BOT_TOKEN не настроен на сервере мини-приложения');

	const params = new URLSearchParams(raw);
	const hash = params.get('hash');
	if (!hash) throw new InitDataError('initData без подписи hash');

	params.delete('hash');
	const dataCheckString = [...params.entries()]
		.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
		.map(([key, value]) => `${key}=${value}`)
		.join('\n');

	const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
	const expected = createHmac('sha256', secret).update(dataCheckString).digest('hex');

	if (!safeEqualHex(expected, hash)) {
		throw new InitDataError('Подпись initData недействительна');
	}

	const authDateSeconds = Number(params.get('auth_date') ?? 0);
	if (!Number.isFinite(authDateSeconds) || authDateSeconds <= 0) {
		throw new InitDataError('initData без auth_date');
	}
	const authDate = new Date(authDateSeconds * 1000);
	if (Date.now() - authDate.getTime() > MAX_AGE_MS) {
		throw new InitDataError('initData устарел — откройте приложение заново');
	}

	let user: TelegramUser;
	try {
		const parsed = JSON.parse(params.get('user') ?? 'null') as TelegramUser | null;
		if (!parsed || typeof parsed.id !== 'number') throw new Error('no user');
		user = parsed;
	} catch {
		throw new InitDataError('initData без пользователя Telegram');
	}

	return {
		user,
		authDate,
		startParam: params.get('start_param'),
		queryId: params.get('query_id'),
	};
}
