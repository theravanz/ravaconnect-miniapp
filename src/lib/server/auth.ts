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

	const botToken = process.env.BOT_TOKEN ?? '';
	return parseInitData(raw, botToken);
}

export function authError(error: unknown) {
	const message =
		error instanceof InitDataError ? error.message : 'Не удалось проверить пользователя';
	return json({ error: message }, { status: 401 });
}
