import type { SubscriptionBundle } from './types';

/**
 * Пустая подписка для SSR и состояния «подписки нет».
 * Реальные данные приходят только из /api/session — демо-заглушек больше нет.
 */
export function emptyBundle(): SubscriptionBundle {
	return {
		plan: null,
		expiresAt: '',
		subscriptionUrl: '',
		traffic: {
			mobile: { usedBytes: 0, limitBytes: null },
			base: { usedBytes: 0, limitBytes: null },
		},
		history: [],
		source: 'none',
	};
}
