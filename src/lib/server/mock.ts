/**
 * Mock-данные подписки для разработки и превью (когда Remnawave не настроен).
 * Генератор детерминированный (seed), чтобы SSR и клиент совпадали.
 */

import type { SubscriptionBundle, TrafficPoint } from '$lib/types';

const DAY_MS = 86_400_000;
const HISTORY_DAYS = 119; // 17 недель

function mulberry32(seed: number): () => number {
	let a = seed | 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function toIsoDate(d: Date): string {
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
		d.getDate(),
	).padStart(2, '0')}`;
}

/** Суточный трафик за 17 недель: будни активнее, есть серии и «пустые» дни. */
function generateHistory(now: Date): TrafficPoint[] {
	const rand = mulberry32(20261130);
	const points: TrafficPoint[] = [];
	for (let i = HISTORY_DAYS - 1; i >= 0; i--) {
		const d = new Date(now.getTime() - i * DAY_MS);
		const dow = d.getDay();
		const weekday = dow >= 1 && dow <= 5;
		const active = rand() < (weekday ? 0.9 : 0.62);
		let bytes = 0;
		if (active) {
			const weight = (weekday ? 0.55 : 0.3) * (0.45 + rand() * 0.95);
			// редкие пиковые дни
			const peak = rand() < 0.08 ? 1.9 : 1;
			bytes = Math.round(weight * peak * 3.4e9);
		}
		points.push({ date: toIsoDate(d), bytes });
	}
	// гарантируем пик и пару нулевых дней для выразительности сетки
	points[points.length - 12].bytes = Math.round(3.4e9);
	points[points.length - 30].bytes = 0;
	points[points.length - 46].bytes = 0;
	return points;
}

export function getMockBundle(now: Date = new Date()): SubscriptionBundle {
	const expires = new Date(now.getTime() + 127 * DAY_MS);
	return {
		plan: 'PRO',
		expiresAt: expires.toISOString(),
		subscriptionUrl: 'https://sub.getlime.app/s/9fK3cR7mXqZpA2vN8dTw',
		traffic: {
			mobile: { usedBytes: Math.round(13.37e9), limitBytes: 50e9 },
			base: { usedBytes: Math.round(41.18e9), limitBytes: 100e9 },
		},
		history: generateHistory(now),
		source: 'mock',
	};
}
