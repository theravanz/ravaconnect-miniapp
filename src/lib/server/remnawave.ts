/**
 * Серверный клиент Remnawave Panel API.
 *
 * Активируется переменными окружения:
 *   REMNAWAVE_API_URL    — базовый URL панели, например https://panel.example.com
 *   REMNAWAVE_API_TOKEN  — API-ключ панели (Bearer)
 *   REMNAWAVE_USERNAME   — username пользователя Remnawave, чья подписка показывается
 *   REMNAWAVE_PLAN       — отображаемое имя тарифа (LITE / PRO / ULTRA), по умолчанию PRO
 *
 * Пока переменные не заданы (или API недоступен) отдаётся mock —
 * интерфейс всегда остаётся работоспособным.
 */

import type { PlanName, SubscriptionBundle, TrafficPart } from '$lib/types';
import { getMockBundle } from './mock';

interface RemnawaveUserResponse {
	response?: Record<string, unknown>;
}

async function fetchBundle(
	base: string,
	token: string,
	username: string,
	plan: PlanName,
): Promise<SubscriptionBundle> {
	const res = await fetch(`${base}/api/users/by-username/${encodeURIComponent(username)}`, {
		headers: {
			Authorization: `Bearer ${token}`,
			Accept: 'application/json',
		},
		signal: AbortSignal.timeout(8000),
	});
	if (!res.ok) throw new Error(`Remnawave API ответил ${res.status}`);

	const json = (await res.json()) as RemnawaveUserResponse;
	const user = json.response ?? (json as unknown as Record<string, unknown>);

	const usedBytes = Number(user['usedTrafficBytes'] ?? 0);
	const rawLimit = user['trafficLimitBytes'];
	const limitBytes = rawLimit == null ? null : Number(rawLimit);
	const expireAt = String(user['expireAt'] ?? '');
	if (!expireAt) throw new Error('Remnawave: поле expireAt отсутствует');

	const basePart: TrafficPart = { usedBytes, limitBytes };
	// TODO(backend): разделение «Мобильный / Базовый» вычисляется на стороне
	// бота по статистике config profiles (Remnawave user instances) —
	// пока мобильный трафик не разбивается и показывается нулевым.
	const mobilePart: TrafficPart = { usedBytes: 0, limitBytes: null };

	return {
		plan,
		expiresAt: expireAt,
		// TODO(backend): subscriptionUrl берётся из user.subscriptionUrl
		subscriptionUrl: String(user['subscriptionUrl'] ?? `${base}/sub/${username}`),
		traffic: { mobile: mobilePart, base: basePart },
		// TODO(backend): суточная история агрегируется ботом из статистики нод Xray.
		history: [],
		source: 'remnawave' as const,
	};
}

export async function getBundle(): Promise<SubscriptionBundle> {
	const base = process.env.REMNAWAVE_API_URL?.replace(/\/$/, '');
	const token = process.env.REMNAWAVE_API_TOKEN;
	const username = process.env.REMNAWAVE_USERNAME;
	const plan = (process.env.REMNAWAVE_PLAN ?? 'PRO') as PlanName;

	if (!base || !token || !username) {
		return getMockBundle();
	}

	try {
		return await fetchBundle(base, token, username, plan);
	} catch (error) {
		console.error('[remnawave] не удалось получить данные, включаю mock:', error);
		return getMockBundle();
	}
}
