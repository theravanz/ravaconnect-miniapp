/**
 * Клиент Remnawave Panel API для мини-приложения.
 *
 * Повторяет логику RavaVPN-web (поиск по telegramId, провижининг,
 * устройства, статистика трафика по squad), но живёт внутри SvelteKit-сервера.
 */

import { getActiveTrafficPlans } from './botdb';

const API_URL = (process.env.REMNAWAVE_API_URL ?? '').trim();
const API_TOKEN = (process.env.REMNAWAVE_API_TOKEN ?? process.env.REMNAWAVE_TOKEN ?? '').trim();
const SQUAD_UUID = (process.env.REMNAWAVE_SQUAD_UUID ?? '').trim();
// Доп. squad для выделенного LTE-канала (если задан).
const LTE_SQUAD_UUID = (process.env.REMNAWAVE_LTE_SQUAD_UUID ?? '').trim();
// Альтернативный squad для тарифов с 1 сервером (LITE), если задан.
const LITE_SQUAD_UUID = (process.env.REMNAWAVE_LITE_SQUAD_UUID ?? '').trim();
const USERNAME_PREFIX = (process.env.REMNAWAVE_USERNAME_PREFIX ?? '').trim();
const TIMEOUT_MS = 5_000;

export function panelEnabled(): boolean {
	return Boolean(API_URL && API_TOKEN);
}

export function provisioningEnabled(): boolean {
	return panelEnabled() && Boolean(SQUAD_UUID);
}

function apiBase(): string {
	const base = API_URL.replace(/\/+$/, '');
	return base.endsWith('/api') ? base : `${base}/api`;
}

export class PanelError extends Error {
	constructor(
		readonly status: number,
		message: string,
	) {
		super(message);
		this.name = 'PanelError';
	}
}

async function request<T>(
	path: string,
	options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {},
): Promise<T> {
	const method = options.method ?? 'GET';
	const res = await fetch(`${apiBase()}${path}`, {
		method,
		headers: {
			Accept: 'application/json',
			Authorization: `Bearer ${API_TOKEN}`,
			...(options.body ? { 'Content-Type': 'application/json' } : {}),
		},
		body: options.body ? JSON.stringify(options.body) : undefined,
		cache: 'no-store',
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});

	if (!res.ok) {
		const details = await res.text().catch(() => '');
		throw new PanelError(
			res.status,
			`Remnawave API ${res.status} ${path}${details ? `: ${details.slice(0, 200)}` : ''}`,
		);
	}

	return (await res.json()) as T;
}

export interface PanelUser {
	id: number;
	username: string;
	status: string;
	trafficLimitBytes: number;
	trafficLimitStrategy: string;
	expireAt: string;
	telegramId: number | null;
	hwidDeviceLimit: number | null;
	subscriptionUrl: string;
	activeInternalSquads?: { uuid: string }[] | null;
	userTraffic?: {
		usedTrafficBytes?: number;
		lifetimeUsedTrafficBytes?: number;
		onlineAt?: string | null;
		lastConnectedAt?: string | null;
	} | null;
}

export interface PanelDevice {
	hwid: string;
	platform: string | null;
	osVersion: string | null;
	deviceModel: string | null;
	userAgent: string | null;
	requestIp: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface PanelTrafficPoint {
	date: string;
	bytes: number;
}

function clampDevices(devices: number): number {
	return Math.min(10, Math.max(1, Math.round(Number(devices) || 1)));
}

async function resolveByTelegramId(tgId: number): Promise<PanelUser | null> {
	const filters = encodeURIComponent(JSON.stringify([{ id: 'telegramId', value: tgId }]));
	const data = await request<{ response?: { users?: PanelUser[] } }>(
		`/users?start=0&size=25&filters=${filters}`,
	);
	const users = data.response?.users ?? [];
	return users.find((user) => Number(user.telegramId) === tgId) ?? null;
}

async function resolveByUsername(username: string): Promise<PanelUser | null> {
	try {
		const data = await request<{ response?: PanelUser }>(
			`/users/by-username/${encodeURIComponent(username)}`,
		);
		return data.response ?? null;
	} catch (error) {
		if (error instanceof PanelError && error.status === 404) return null;
		throw error;
	}
}

export async function resolvePanelUser(tgId: string): Promise<PanelUser | null> {
	if (!panelEnabled() || !/^\d+$/.test(tgId)) return null;
	const numeric = Number(tgId);
	const mode = (process.env.REMNAWAVE_LOOKUP ?? '').trim().toLowerCase();

	if (mode === 'username') {
		return resolveByUsername(`${USERNAME_PREFIX}${tgId}`);
	}

	if (mode === 'telegram' || mode === 'telegramid') {
		return resolveByTelegramId(numeric);
	}

	try {
		const byTelegram = await resolveByTelegramId(numeric);
		if (byTelegram) return byTelegram;
	} catch (error) {
		if (!(error instanceof PanelError) || ![400, 404].includes(error.status)) throw error;
	}

	return resolveByUsername(`${USERNAME_PREFIX}${tgId}`);
}

export type ProvisionResult =
	| { ok: true; action: 'created' | 'updated' }
	| {
			ok: false;
			reason: 'disabled' | 'no_squad' | 'no_lte_squad' | 'invalid' | 'expired' | 'error';
			error?: string;
	  };

/** Создаёт/продлевает пользователя в панели по данным подписки из базы бота. */
export async function provisionPanelUser(input: {
	tgId: string;
	devices: number;
	expireAt: Date;
	trafficGb?: number | null;
	/** Есть ли в тарифе выделенный LTE-канал (lte_gb > 0). */
	lte?: boolean;
	/** Число серверов/нод из тарифа (LITE — 1, остальные — 9). */
	servers?: number;
	/** Тариф из заказа: LITE / BASIC / PRO / ULTRA / CUSTOM. */
	planId?: string;
}): Promise<ProvisionResult> {
	if (!panelEnabled()) return { ok: false, reason: 'disabled' };
	if (!SQUAD_UUID) return { ok: false, reason: 'no_squad' };
	if (input.lte && !LTE_SQUAD_UUID) return { ok: false, reason: 'no_lte_squad' };
	if (!/^\d+$/.test(input.tgId)) return { ok: false, reason: 'invalid' };
	if (input.expireAt.getTime() <= Date.now()) return { ok: false, reason: 'expired' };

	const tgId = Number(input.tgId);
	const devices = clampDevices(input.devices);

	try {
		let user = await resolvePanelUser(input.tgId);

		if (user?.telegramId != null && Number(user.telegramId) !== tgId) {
			user = null;
		}

		// Управляемыми считаем только squad'ы из env: их пересобираем по
		// тарифу (чтобы при смене тарифа снялся лишний LTE/серверный доступ).
		// Остальные squad'ы пользователя сохраняем.
		const managed = new Set(
			[SQUAD_UUID, LTE_SQUAD_UUID, LITE_SQUAD_UUID].filter(Boolean),
		);
		const squads = new Set(
			(user?.activeInternalSquads ?? [])
				.map((squad) => squad.uuid)
				.filter((uuid) => !managed.has(uuid)),
		);

		const useLiteSquad =
			Boolean(LITE_SQUAD_UUID) &&
			(input.servers !== undefined ? input.servers <= 1 : input.planId === 'LITE');
		const baseSquad = useLiteSquad ? LITE_SQUAD_UUID : SQUAD_UUID;
		squads.add(baseSquad);
		if (input.lte && LTE_SQUAD_UUID) squads.add(LTE_SQUAD_UUID);

		const trafficLimitBytes =
			input.trafficGb === undefined
				? undefined
				: input.trafficGb === null
					? 0
					: Math.max(0, Math.round(Number(input.trafficGb) * 1e9));

		const common = {
			telegramId: tgId,
			expireAt: input.expireAt.toISOString(),
			status: 'ACTIVE' as const,
			...(trafficLimitBytes !== undefined
				? { trafficLimitBytes, trafficLimitStrategy: 'MONTH' as const }
				: {}),
			hwidDeviceLimit: devices,
			activeInternalSquads: [...squads],
		};

		if (user) {
			await request('/users', { method: 'PATCH', body: { id: user.id, ...common } });
			return { ok: true, action: 'updated' };
		}

		const usernameRaw = `${USERNAME_PREFIX}${input.tgId}`;
		const username = usernameRaw.length >= 3 ? usernameRaw : `tg_${input.tgId}`;

		try {
			await request('/users', { method: 'POST', body: { username, ...common } });
		} catch (error) {
			if (!(error instanceof PanelError) || error.status !== 409) throw error;
			user = await resolvePanelUser(input.tgId);
			if (!user) return { ok: false, reason: 'error', error: `username ${username} занят` };
			await request('/users', { method: 'PATCH', body: { id: user.id, ...common } });
		}

		return { ok: true, action: 'created' };
	} catch (error) {
		return { ok: false, reason: 'error', error: (error as Error).message };
	}
}

export async function fetchDevices(userId: number): Promise<PanelDevice[]> {
	try {
		const data = await request<{ response?: { devices?: PanelDevice[] } }>(
			`/hwid/devices/${userId}`,
		);
		return data.response?.devices ?? [];
	} catch (error) {
		console.warn('[panel] devices unavailable:', (error as Error).message);
		return [];
	}
}

export async function deleteDevice(userId: number, hwid: string): Promise<void> {
	await request('/hwid/devices/delete', { method: 'POST', body: { userId, hwid } });
}

export async function deleteAllDevices(userId: number): Promise<void> {
	await request('/hwid/devices/delete-all', { method: 'POST', body: { userId } });
}

function isoDate(date: Date): string {
	return date.toISOString().slice(0, 10);
}

function usageRange(strategy: string): { start: string; end: string } {
	const end = new Date();
	const start = new Date(end);
	switch (strategy) {
		case 'DAY':
			start.setUTCDate(start.getUTCDate() - 1);
			break;
		case 'WEEK':
			start.setUTCDate(start.getUTCDate() - 7);
			break;
		case 'MONTH':
			start.setUTCDate(1);
			break;
		default:
			start.setUTCDate(start.getUTCDate() - 30);
			break;
	}
	return { start: isoDate(start), end: isoDate(end) };
}

export async function fetchTrafficSeries(
	userId: number,
	strategy: string,
): Promise<PanelTrafficPoint[]> {
	try {
		const { start, end } = usageRange(strategy);
		const data = await request<{
			response?: { categories?: string[]; sparklineData?: number[] };
		}>(`/bandwidth-stats/users/${userId}?start=${start}&end=${end}`);

		const categories = data.response?.categories ?? [];
		const values = data.response?.sparklineData ?? [];
		return categories
			.map((date, index) => ({ date, bytes: Number(values[index] ?? 0) || 0 }))
			.filter((point) => point.bytes > 0);
	} catch (error) {
		console.warn('[panel] traffic stats unavailable:', (error as Error).message);
		return [];
	}
}

/** Daily traffic for one user, restricted to nodes reachable through a squad. */
export async function fetchSquadTrafficBytes(
	userId: number,
	squadUuid: string,
	start: string,
	end: string,
): Promise<number | null> {
	if (!squadUuid) return null;
	try {
		const data = await request<{
			response?: { categories?: string[]; sparklineData?: number[] };
		}>(`/bandwidth-stats/internal-squads/${encodeURIComponent(squadUuid)}/users/${userId}/usage?start=${start}&end=${end}`);
		const values = data.response?.sparklineData;
		if (!Array.isArray(values)) return null;
		return values.reduce((total, value) => total + (Number(value) || 0), 0);
	} catch (error) {
		console.warn('[panel] squad traffic stats unavailable:', (error as Error).message);
		return null;
	}
}

export function currentMonthRange(): { start: string; end: string } {
	const now = new Date();
	const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
	return { start: isoDate(start), end: isoDate(now) };
}

function paidTrafficGb(metaRaw: string | null, key: 'traffic_gb' | 'lte_gb'): number | null | undefined {
	if (!metaRaw) return undefined;
	try {
		const meta = JSON.parse(metaRaw) as Record<string, unknown>;
		if (meta.unlimited === true || meta[key] === null) return null;
		if (meta[key] === undefined) return undefined;
		const value = Number(meta[key]);
		return Number.isFinite(value) && value >= 0 ? value : undefined;
	} catch {
		return undefined;
	}
}

/** Disable only a depleted squad; keep the user's single subscription active. */
export async function enforceSquadTrafficLimits(): Promise<{ checked: number; changed: number }> {
	if (!panelEnabled() || !SQUAD_UUID || !LTE_SQUAD_UUID) return { checked: 0, changed: 0 };
	const plans = await getActiveTrafficPlans();
	const { start, end } = currentMonthRange();
	let checked = 0;
	let changed = 0;

	for (const plan of plans) {
		const baseGb = paidTrafficGb(plan.meta, 'traffic_gb');
		const lteGb = paidTrafficGb(plan.meta, 'lte_gb');
		if (baseGb === undefined && lteGb === undefined) continue;
		const user = await resolvePanelUser(plan.user_id).catch(() => null);
		if (!user || user.status !== 'ACTIVE') continue;
		const planMeta = (() => {
			try { return JSON.parse(plan.meta ?? '{}') as Record<string, unknown>; }
			catch { return {}; }
		})();
		const useLite = String(planMeta.plan_id ?? '').toUpperCase() === 'LITE';
		const baseSquad = useLite && LITE_SQUAD_UUID ? LITE_SQUAD_UUID : SQUAD_UUID;
		const baseUsage = baseGb == null || baseGb === undefined ? 0 : await fetchSquadTrafficBytes(user.id, baseSquad, start, end);
		const lteUsage = lteGb == null || lteGb === undefined
			? 0
			: await fetchSquadTrafficBytes(user.id, LTE_SQUAD_UUID, start, end);
		if ((baseGb != null && baseUsage === null) || (lteGb != null && lteGb !== undefined && lteUsage === null)) continue;
		checked += 1;

		const squads = new Set((user.activeInternalSquads ?? []).map((squad) => squad.uuid));
		const hadBase = squads.has(baseSquad);
		const hadLte = squads.has(LTE_SQUAD_UUID);
		const shouldHaveBase = baseGb === undefined ? hadBase : baseGb === null || (baseUsage ?? 0) < baseGb * 1e9;
		const shouldHaveLte = lteGb === undefined ? hadLte : lteGb === null ? false : (lteUsage ?? 0) < lteGb * 1e9;
		if (shouldHaveBase) squads.add(baseSquad); else squads.delete(baseSquad);
		if (shouldHaveLte) squads.add(LTE_SQUAD_UUID); else squads.delete(LTE_SQUAD_UUID);
		if (hadBase === shouldHaveBase && hadLte === shouldHaveLte) continue;

		await request('/users', {
			method: 'PATCH',
			body: { id: user.id, activeInternalSquads: [...squads] },
		});
		changed += 1;
	}
	return { checked, changed };
}
