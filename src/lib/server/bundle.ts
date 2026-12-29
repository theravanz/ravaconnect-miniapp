/**
 * Сборка данных для мини-приложения: подписка из базы бота + Remnawave.
 *
 * Всё, что видит пользователь (срок, тариф, трафик, ссылка, устройства),
 * приходит из этих двух источников. Если панель недоступна, остаётся
 * подписка из базы бота и пустой трафик — интерфейс не ломается.
 */

import type { SessionPayload, SubscriptionBundle, SubscriptionInfo } from '$lib/types';
import { DEFAULT_CATALOG } from '$lib/tariffs';
import { emptyBundle } from '$lib/empty';
import {
	botDbEnabled,
	createTrialSubscription,
	getBotUser,
	getLatestPaidMeta,
	getLatestSubscription,
	getMiniappCatalog,
	getPlan,
	getTrialSettings,
	type BotSubscriptionRow,
} from './botdb';
import {
	fetchDevices,
	fetchTrafficSeries,
	fetchSquadTrafficBytes,
	currentMonthRange,
	panelEnabled,
	provisioningEnabled,
	provisionPanelUser,
	resolvePanelUser,
	type PanelUser,
} from './panel';

export class BannedError extends Error {
	constructor() {
		super('Аккаунт заблокирован');
		this.name = 'BannedError';
	}
}

function tierFromDevices(devices: number): 'LITE' | 'BASIC' | 'PRO' | 'ULTRA' {
	if (devices <= 1) return 'LITE';
	if (devices <= 2) return 'BASIC';
	if (devices <= 4) return 'PRO';
	return 'ULTRA';
}

function isSubscriptionActive(sub: BotSubscriptionRow | null): boolean {
	return Boolean(sub && sub.status === 'active' && Number(sub.expires_at_ms) > Date.now());
}

/**
 * Подписка пользователя. Если у него ещё никогда не было подписки,
 * начисляем пробный период из настроек бота (админка → «Пробная подписка»).
 */
async function resolveSubscription(
	tgId: string,
	username: string | null,
): Promise<BotSubscriptionRow | null> {
	const existing = await getLatestSubscription(tgId);
	if (existing) return existing;

	const trial = await getTrialSettings().catch((error) => {
		console.warn('[bundle] trial settings failed:', (error as Error).message);
		return { enabled: false, days: 0 };
	});
	if (!trial.enabled || trial.days <= 0) return null;

	try {
		const created = await createTrialSubscription(tgId, username, trial.days);
		if (created) console.info(`[bundle] trial ${trial.days}d granted to ${tgId}`);
		return created;
	} catch (error) {
		console.warn('[bundle] trial activation failed:', (error as Error).message);
		return null;
	}
}

function botUsername(): string {
	return (process.env.BOT_USERNAME ?? 'RavaVPN_bot').replace(/^@/, '');
}

function panelNeedsSync(user: PanelUser, sub: BotSubscriptionRow, devices: number | null): boolean {
	// LIMITED is Remnawave's traffic quota enforcement state. Don't reactivate
	// it during a dashboard read; the monthly panel reset owns this transition.
	if (user.status === 'LIMITED') return false;
	if (user.status !== 'ACTIVE') return true;
	const panelExpiry = new Date(user.expireAt).getTime();
	if (!Number.isFinite(panelExpiry)) return true;
	if (panelExpiry + 60_000 < Number(sub.expires_at_ms)) return true;
	if (devices != null && Number(user.hwidDeviceLimit ?? -1) !== devices) return true;
	return false;
}

async function ensurePanelUser(
	tgId: string,
	sub: BotSubscriptionRow | null,
	devices: number | null,
	trafficGb: number | null | undefined,
	tariff?: { planId?: string; lte?: boolean; servers?: number },
): Promise<PanelUser | null> {
	let user = await resolvePanelUser(tgId).catch((error) => {
		console.warn('[bundle] panel lookup failed:', (error as Error).message);
		return null;
	});

	if (!sub || !isSubscriptionActive(sub) || !provisioningEnabled()) return user;

	const desired = {
		tgId,
		devices: devices ?? 3,
		expireAt: new Date(Number(sub.expires_at_ms)),
		...(trafficGb !== undefined ? { trafficGb } : {}),
		...(tariff?.lte !== undefined ? { lte: tariff.lte } : {}),
		...(tariff?.servers !== undefined ? { servers: tariff.servers } : {}),
		...(tariff?.planId ? { planId: tariff.planId } : {}),
	};

	if (!user) {
		const created = await provisionPanelUser(desired);
		if (created.ok) user = await resolvePanelUser(tgId);
	} else if (panelNeedsSync(user, sub, devices)) {
		const updated = await provisionPanelUser(desired);
		if (updated.ok) user = (await resolvePanelUser(tgId)) ?? user;
	}

	return user;
}

export async function loadSession(
	tgId: string,
	telegram?: { first_name?: string; last_name?: string; username?: string; photo_url?: string },
): Promise<SessionPayload> {
	const displayName =
		[telegram?.first_name, telegram?.last_name].filter(Boolean).join(' ').trim() ||
		(telegram?.username ? `@${telegram.username}` : `ID ${tgId}`);

	// Без базы бота показываем честное пустое состояние вместо демо-подписки.
	if (!botDbEnabled()) {
		console.warn('[bundle] BOT_DATABASE_URL не настроен — данные подписки недоступны');
		return {
			user: {
				telegramId: tgId,
				username: telegram?.username ?? null,
				displayName,
				photoUrl: telegram?.photo_url ?? null,
				isBanned: false,
				referralBalance: 0,
				walletBalance: 0,
				referralCode: null,
				referralLink: null,
				invitedCount: 0,
			},
			bundle: emptyBundle(),
			subscription: {
				status: 'none',
				planKey: null,
				planLabel: null,
				devices: 0,
				expiresAt: null,
			},
			devices: [],
			panel: { enabled: panelEnabled(), linked: false, deviceLimit: null },
			catalog: DEFAULT_CATALOG,
		};
	}

	const botUser = await getBotUser(tgId);
	if (botUser?.is_banned) {
		throw new BannedError();
	}

	const catalog = await getMiniappCatalog().catch((error) => {
		console.warn('[bundle] catalog failed:', (error as Error).message);
		return DEFAULT_CATALOG;
	});

	const sub = await resolveSubscription(tgId, telegram?.username ?? null);
	const active = isSubscriptionActive(sub);

	// Что именно куплено в мини-аппе: устройства и лимит трафика лежат в meta
	// последнего оплаченного платежа. Это страховка, пока бот не применил
	// миграцию devices, и способ выставить лимит трафика в панели.
	const paidMeta = active ? await getLatestPaidMeta(tgId).catch(() => null) : null;
	const metaDevices = Number(paidMeta?.['devices']);
	const devicesKnown = active
		? Number.isFinite(metaDevices) && metaDevices > 0
			? metaDevices
			: (sub?.devices ?? null)
		: null;

	const trafficRaw = paidMeta?.['traffic_gb'];
	const trafficGb =
		trafficRaw === undefined
			? undefined
			: trafficRaw === null
				? null
				: Number.isFinite(Number(trafficRaw))
					? Number(trafficRaw)
					: undefined;

	const lteRaw = paidMeta?.['lte_gb'];
	const lteGb =
		lteRaw === undefined
			? undefined
			: lteRaw === null
				? null
				: Number.isFinite(Number(lteRaw))
					? Number(lteRaw)
					: undefined;

	// В панели один общий лимит: базовый трафик + LTE.
	const panelTrafficGb =
		trafficGb === null ? null : trafficGb !== undefined ? trafficGb + (lteGb ?? 0) : undefined;

	// Тариф из meta нужен, чтобы при синхронизации панели выставить squad'ы
	// (LITE / общий / LTE) и число серверов — руками из админки или после оплаты.
	const paidPlanId =
		typeof paidMeta?.['plan_id'] === 'string' ? paidMeta.plan_id.toUpperCase() : undefined;
	let tariffInfo: { planId?: string; lte?: boolean; servers?: number } | undefined;
	if (paidPlanId === 'CUSTOM') {
		tariffInfo = {
			planId: 'CUSTOM',
			servers: catalog.custom.servers,
			lte: lteGb != null && lteGb > 0,
		};
	} else if (paidPlanId && paidPlanId in catalog.plans) {
		const plan = catalog.plans[paidPlanId as keyof typeof catalog.plans];
		tariffInfo = {
			planId: paidPlanId,
			servers: plan.servers,
			lte: lteGb !== undefined ? lteGb != null && lteGb > 0 : plan.lteGb != null && plan.lteGb > 0,
		};
	}

	const user = await ensurePanelUser(
		tgId,
		sub,
		devicesKnown,
		panelTrafficGb,
		tariffInfo,
	);

	const expiresAtMs = active
		? Number(sub!.expires_at_ms)
		: user?.expireAt
			? new Date(user.expireAt).getTime()
			: (Number(sub?.expires_at_ms) || Date.now());

	const devicesCount = active
		? (devicesKnown ?? 3)
		: Number(user?.hwidDeviceLimit ?? devicesKnown ?? 0);
	const tier = devicesCount > 0 ? tierFromDevices(devicesCount) : null;

	const planKey = active ? sub!.plan : user ? 'panel' : null;
	const planInfo = active ? await getPlan(sub!.plan).catch(() => null) : null;

	const [devices, history] = user
		? await Promise.all([
				fetchDevices(user.id),
				fetchTrafficSeries(user.id, user.trafficLimitStrategy),
			])
		: [[], []];

	const panelUsedBytes = Number(user?.userTraffic?.usedTrafficBytes ?? 0) || 0;
	const usedBytes =
		user?.trafficLimitStrategy === 'MONTH' && history.length > 0
			? history.reduce((total, point) => total + point.bytes, 0)
			: panelUsedBytes;
	const liteSquadUuid = process.env.REMNAWAVE_LITE_SQUAD_UUID?.trim() ?? '';
	const userSquads = new Set((user?.activeInternalSquads ?? []).map((squad) => squad.uuid));
	const baseSquadUuid =
		liteSquadUuid && userSquads.has(liteSquadUuid)
			? liteSquadUuid
			: process.env.REMNAWAVE_SQUAD_UUID?.trim() ?? '';
	const monthRange = currentMonthRange();
	const squadUsage = user && process.env.REMNAWAVE_LTE_SQUAD_UUID
		? await Promise.all([
				fetchSquadTrafficBytes(user.id, baseSquadUuid, monthRange.start, monthRange.end),
				fetchSquadTrafficBytes(user.id, process.env.REMNAWAVE_LTE_SQUAD_UUID.trim(), monthRange.start, monthRange.end),
			])
		: [null, null];
	const baseUsedBytes = squadUsage[0] ?? usedBytes;
	const mobileUsedBytes = squadUsage[1] ?? Math.max(usedBytes - baseUsedBytes, 0);
	const baseLimitBytes = trafficGb == null ? null : trafficGb !== undefined ? trafficGb * 1e9 : null;
	const mobileLimitBytes = lteGb == null ? null : lteGb !== undefined ? lteGb * 1e9 : null;

	const bundle: SubscriptionBundle = {
		plan: active ? tier : null,
		expiresAt: Number.isFinite(expiresAtMs) ? new Date(expiresAtMs).toISOString() : '',
		subscriptionUrl: user?.subscriptionUrl ?? '',
		traffic: {
			mobile: { usedBytes: mobileUsedBytes, limitBytes: mobileLimitBytes },
			base: { usedBytes: baseUsedBytes, limitBytes: baseLimitBytes },
		},
		history,
		source: user ? 'remnawave' : sub ? 'bot' : 'none',
	};

	const subscription: SubscriptionInfo = {
		status: active ? (sub!.plan === '3d' ? 'trial' : 'active') : sub ? 'expired' : 'none',
		planKey,
		planLabel: planInfo?.name ?? (user ? `VPN · ${devicesCount || 1} устр.` : null),
		devices: devicesCount,
		expiresAt: sub ? new Date(Number(sub.expires_at_ms)).toISOString() : (user?.expireAt ?? null),
	};

	const referralCode = botUser?.referral_code ?? null;

	return {
		user: {
			telegramId: tgId,
			username: telegram?.username ?? botUser?.username ?? null,
			displayName,
			photoUrl: telegram?.photo_url ?? null,
			isBanned: false,
			referralBalance: Number(botUser?.referral_balance ?? 0) || 0,
			walletBalance: Number(botUser?.wallet_balance ?? 0) || 0,
			referralCode,
			referralLink: referralCode
				? `https://t.me/${botUsername()}?start=ref_${encodeURIComponent(referralCode)}`
				: null,
			invitedCount: Number(botUser?.invited_count ?? 0) || 0,
		},
		bundle,
		subscription,
		devices: devices.map((device) => ({
			hwid: device.hwid,
			platform: device.platform,
			osVersion: device.osVersion,
			deviceModel: device.deviceModel,
			lastActive: device.updatedAt ?? device.createdAt ?? null,
		})),
		panel: {
			enabled: panelEnabled(),
			linked: Boolean(user),
			deviceLimit: user?.hwidDeviceLimit ?? null,
		},
		catalog,
	};
}
