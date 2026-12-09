import { json } from '@sveltejs/kit';
import { InitDataError, parseInitData, type ParsedInitData } from './init-data';

/**
 * Достаёт и проверяет Telegram initData из заголовка Authorization.
 * Клиент отправляет `Authorization: tma <initData>`.
 */
export function authenticate(request: Request): ParsedInitData {
	const header = request.headers.get('authorization') ?? '';
	const raw = header.startsWith('tma ')
		? header.slice(4).trim()
		: header.startsWith('Bearer ')
			? header.slice(7).trim()
			: '';

	const tokens = [
		process.env.BOT_TOKEN ?? '',
		...(process.env.MIRROR_BOT_TOKENS ?? '').split(','),
	]
		.map((t) => t.trim())
		.filter(Boolean);

	if (tokens.length === 0) {
		throw new InitDataError('BOT_TOKEN не настроен на сервере мини-приложения');
	}

	let lastError: unknown;
	for (const token of tokens) {
		try {
			return parseInitData(raw, token);
		} catch (err) {
			lastError = err;
		}
	}
	throw lastError ?? new InitDataError('Подпись initData недействительна');
}

export function authError(error: unknown) {
	const message =
		error instanceof InitDataError ? error.message : 'Не удалось проверить пользователя';
	return json({ error: message }, { status: 401 });
}
