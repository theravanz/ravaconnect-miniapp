/** Название тарифного плана (позже придёт из Remnawave). */
export type PlanName = 'LITE' | 'PRO' | 'ULTRA';

/** Откуда получены данные подписки. */
export type DataSource = 'remnawave' | 'mock';

/** Часть трафика: использовано и лимит (null — безлимит). */
export interface TrafficPart {
	usedBytes: number;
	limitBytes: number | null;
}

/** Точка дневной статистики трафика. */
export interface TrafficPoint {
	/** YYYY-MM-DD */
	date: string;
	bytes: number;
}

/** Полный комплект данных подписки пользователя (страница «Главная»). */
export interface SubscriptionBundle {
	plan: PlanName | null;
	/** ISO-дата окончания подписки */
	expiresAt: string;
	subscriptionUrl: string;
	traffic: {
		mobile: TrafficPart;
		base: TrafficPart;
	};
	history: TrafficPoint[];
	source: DataSource;
}

/** Метаданные страницы-заглушки документации. */
export interface DocMeta {
	title: string;
	description: string;
}

/** Идентификация пользователя Telegram (или mock-пользователь в браузере). */
export interface Identity {
	displayName: string;
	username: string;
	telegramId: string;
	photoUrl: string | null;
	source: 'telegram' | 'mock';
}
