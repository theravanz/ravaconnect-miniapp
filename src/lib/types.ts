/** Название тарифного плана в интерфейсе. */
import type { TariffCatalog } from './tariffs';

export type PlanName = 'LITE' | 'BASIC' | 'PRO' | 'ULTRA';

/** Откуда получены данные подписки. */
export type DataSource = 'remnawave' | 'bot' | 'none';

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

/** Идентификация пользователя Telegram. */
export interface Identity {
	displayName: string;
	username: string;
	telegramId: string;
	photoUrl: string | null;
	source: 'telegram';
}

/** Состояние подписки из базы бота. */
export type SubscriptionStatus = 'none' | 'trial' | 'active' | 'expired';

export interface SubscriptionInfo {
	status: SubscriptionStatus;
	planKey: string | null;
	planLabel: string | null;
	devices: number;
	expiresAt: string | null;
}

/** Устройство из Remnawave (HWID). */
export interface VpnDeviceInfo {
	hwid: string;
	platform: string | null;
	osVersion: string | null;
	deviceModel: string | null;
	lastActive: string | null;
}

/** Ответ GET /api/session. */
export interface SessionPayload {
	user: {
		telegramId: string;
		username: string | null;
		displayName: string;
		photoUrl: string | null;
		isBanned: boolean;
		/** Реферальный баланс из базы бота, ₽. */
		referralBalance: number;
		/** Баланс кошелька для оплаты подписок, ₽. */
		walletBalance: number;
		/** Реферальный код для приглашения друзей. */
		referralCode: string | null;
		/** Готовая ссылка-приглашение в бота. */
		referralLink: string | null;
		/** Сколько пользователей пришло по ссылке. */
		invitedCount: number;
	};
	bundle: SubscriptionBundle;
	subscription: SubscriptionInfo;
	devices: VpnDeviceInfo[];
	panel: {
		enabled: boolean;
		linked: boolean;
		deviceLimit: number | null;
	};
	/** Актуальный каталог тарифов из базы бота. */
	catalog: TariffCatalog;
}
