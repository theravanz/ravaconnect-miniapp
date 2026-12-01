/**
 * Обёртка над Telegram WebApp SDK (вендорен в static/telegram-web-app.js).
 * Вне Telegram (обычный браузер) все функции безопасно деградируют в mock-режим.
 */

import type { Identity } from './types';

export function getWebApp(): TelegramWebApp | null {
	if (typeof window === 'undefined') return null;
	return window.Telegram?.WebApp ?? null;
}

/** ready + expand + цвета шапки/фона под дизайн. Вызвать один раз на клиенте. */
export function initTelegram(): void {
	const wa = getWebApp();
	if (!wa) return;
	try {
		wa.ready();
		wa.expand();
		wa.setHeaderColor('#0a0b08');
		wa.setBackgroundColor('#0a0b08');
		// Bot API 7.7+: свайп вниз по контенту больше не тянет/сворачивает мини-апп,
		// поэтому закреплённые снизу элементы (hotbar, кнопка покупки) не «уезжают».
		if (wa.isVersionAtLeast?.('7.7')) wa.disableVerticalSwipes?.();
	} catch {
		/* старые клиенты могут не поддерживать часть методов */
	}
}

/** Кто смотрит приложение: пользователь Telegram или mock-пользователь. */
export function getIdentity(): Identity {
	const user = getWebApp()?.initDataUnsafe?.user;
	if (user) {
		return {
			displayName: [user.first_name, user.last_name].filter(Boolean).join(' ').trim(),
			username: user.username ?? `id${user.id}`,
			telegramId: String(user.id),
			photoUrl: user.photo_url ?? null,
			source: 'telegram',
		};
	}
	return {
		displayName: 'Александр',
		username: 'alex_dev',
		telegramId: '85421937',
		photoUrl: null,
		source: 'mock',
	};
}

/** Тактильный отклик: 'light'|'medium'|'heavy' — impact, остальные — notification. */
let lastHapticAt = 0;

export function haptic(kind: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error'): void {
	const hf = getWebApp()?.HapticFeedback;
	if (!hf) return;
	const now = performance.now();
	if (now - lastHapticAt < 45) return;
	lastHapticAt = now;
	try {
		if (kind === 'success' || kind === 'warning' || kind === 'error') {
			hf.notificationOccurred(kind);
		} else {
			hf.impactOccurred(kind);
		}
	} catch {
		/* игнорируем */
	}
}

/** Открыть внешнюю ссылку (в Telegram — через нативный клиент). */
export function openExternal(url: string): void {
	const wa = getWebApp();
	if (wa) {
		wa.openLink(url);
	} else {
		window.open(url, '_blank', 'noopener,noreferrer');
	}
}
