/**
 * Клиентское состояние сессии мини-приложения.
 *
 * Данные загружаются с /api/session: сервер проверяет Telegram initData,
 * читает подписку из базы бота и Remnawave. Вне Telegram данные не
 * запрашиваются, а SSR отдаёт пустое состояние (+page.server.ts).
 */

import { SvelteURLSearchParams } from 'svelte/reactivity';
import { showToast } from '$lib/stores/app.svelte';
import { setCatalog } from '$lib/stores/catalog.svelte';
import { getWebApp, haptic } from '$lib/telegram';
import { t } from '$lib/i18n';
import type { DurationMonths, PlanId } from '$lib/tariffs';
import type { SessionPayload } from '$lib/types';

interface PaymentItem {
	id: string;
	orderId: string | null;
	amount: number;
	kind: string;
	status: string;
	createdAt: string;
}

export type { PaymentItem };

interface SessionState {
	loading: boolean;
	ready: boolean;
	payload: SessionPayload | null;
	error: string | null;
	purchasing: boolean;
	pendingOrder: string | null;
	history: PaymentItem[] | null;
}

export const session = $state<SessionState>({
	loading: false,
	ready: false,
	payload: null,
	error: null,
	purchasing: false,
	pendingOrder: null,
	history: null,
});

function initData(): string {
	return getWebApp()?.initData ?? '';
}

export function isTelegram(): boolean {
	return Boolean(initData());
}

function authHeaders(): HeadersInit {
	return { Authorization: `tma ${initData()}` };
}

export async function refreshSession(): Promise<SessionPayload | null> {
	if (!isTelegram()) {
		session.ready = true;
		return null;
	}

	session.loading = true;
	try {
		const res = await fetch('/api/session', {
			headers: authHeaders(),
			cache: 'no-store',
		});
		const data = (await res.json().catch(() => ({}))) as SessionPayload | { error?: string };
		if (!res.ok) throw new Error(('error' in data && data.error) || `HTTP ${res.status}`);
		session.payload = data as SessionPayload;
		setCatalog(session.payload.catalog);
		session.error = null;
		return session.payload;
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Не удалось загрузить данные';
		session.error = message;
		console.error('[session] refresh failed:', message);
		return null;
	} finally {
		session.loading = false;
		session.ready = true;
	}
}

/** История платежей из базы бота (последние 30). */
export async function refreshHistory(): Promise<PaymentItem[] | null> {
	if (!isTelegram()) return null;
	try {
		const res = await fetch('/api/history', {
			headers: authHeaders(),
			cache: 'no-store',
		});
		const data = (await res.json().catch(() => ({}))) as
			{ items?: PaymentItem[] } | { error?: string };
		if (!res.ok) throw new Error(('error' in data && data.error) || `HTTP ${res.status}`);
		session.history = (data as { items?: PaymentItem[] }).items ?? [];
		return session.history;
	} catch (error) {
		console.warn('[session] history failed:', error);
		return null;
	}
}

export type PaymentProviderId = 'platega' | 'rollypay';

export interface PaymentProviderInfo {
	id: PaymentProviderId;
	title: string;
	enabled: boolean;
	methods: string[];
	requiresEmail: boolean;
}

/** Список платёжных шлюзов и способов из GET /api/payments/methods. */
export async function fetchPaymentProviders(): Promise<PaymentProviderInfo[]> {
	try {
		const res = await fetch('/api/payments/methods', { cache: 'no-store' });
		const data = (await res.json().catch(() => ({}))) as {
			providers?: PaymentProviderInfo[];
		};
		if (!res.ok) return [];
		return Array.isArray(data.providers) ? data.providers : [];
	} catch {
		return [];
	}
}

export interface PurchaseRequest {
	planId: PlanId;
	months: DurationMonths;
	devices?: number;
	trafficIdx?: number;
	lteIdx?: number;
	paymentMethod: string;
	/** Платёжный шлюз: platega | rollypay. */
	provider?: string;
	/** Email для чека — обязателен при оплате через платёжный шлюз. */
	email?: string;
	/** Промокод, если пользователь его ввёл. */
	promo?: string;
	gift?: boolean;
}

export async function purchase(
	input: PurchaseRequest,
): Promise<{ paymentUrl: string; orderId: string; amount: number; giftLink?: string }> {
	if (!isTelegram()) throw new Error('Покупка доступна только внутри Telegram');
	session.purchasing = true;
	try {
		const res = await fetch('/api/purchase', {
			method: 'POST',
			headers: { ...authHeaders(), 'Content-Type': 'application/json' },
			body: JSON.stringify(input),
		});
		const data = (await res.json().catch(() => ({}))) as
			{ paymentUrl: string; orderId: string; amount: number; giftLink?: string } | { error?: string };
		if (!res.ok) throw new Error(('error' in data && data.error) || `HTTP ${res.status}`);
		const result = data as { paymentUrl: string; orderId: string; amount: number; giftLink?: string };
		session.pendingOrder = result.orderId;
		return result;
	} finally {
		session.purchasing = false;
	}
}

export async function claimGift(code: string): Promise<void> {
	const res = await fetch('/api/gifts/claim', {
		method: 'POST',
		headers: { ...authHeaders(), 'Content-Type': 'application/json' },
		body: JSON.stringify({ code }),
	});
	const data = (await res.json().catch(() => ({}))) as { error?: string };
	if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
	await refreshSession();
}

/** Создаёт платёж на пополнение кошелька. */
export async function topupWallet(
	amount: number,
	paymentMethod: string,
	email: string,
	provider?: string,
): Promise<{ paymentUrl: string; orderId: string; amount: number }> {
	if (!isTelegram()) throw new Error('Пополнение доступно только внутри Telegram');
	const res = await fetch('/api/wallet/topup', {
		method: 'POST',
		headers: { ...authHeaders(), 'Content-Type': 'application/json' },
		body: JSON.stringify({ amount, paymentMethod, email, provider }),
	});
	const data = (await res.json().catch(() => ({}))) as
		{ paymentUrl: string; orderId: string; amount: number } | { error?: string };
	if (!res.ok) throw new Error(('error' in data && data.error) || `HTTP ${res.status}`);
	const result = data as { paymentUrl: string; orderId: string; amount: number };
	session.pendingOrder = result.orderId;
	return result;
}

/** Оплачивает подписку с кошелька без платёжного шлюза. */
export async function payFromWallet(
	input: Omit<PurchaseRequest, 'paymentMethod'>,
): Promise<{ orderId: string; amount: number; expiresAt: string; balance: number }> {
	if (!isTelegram()) throw new Error('Оплата доступна только внутри Telegram');
	session.purchasing = true;
	try {
		const res = await fetch('/api/wallet/pay', {
			method: 'POST',
			headers: { ...authHeaders(), 'Content-Type': 'application/json' },
			body: JSON.stringify(input),
		});
		const data = (await res.json().catch(() => ({}))) as
			| { orderId: string; amount: number; expiresAt: string; balance: number }
			| { error?: string };
		if (!res.ok) throw new Error(('error' in data && data.error) || `HTTP ${res.status}`);
		const result = data as {
			orderId: string;
			amount: number;
			expiresAt: string;
			balance: number;
		};
		if (session.payload) session.payload.user.walletBalance = result.balance;
		return result;
	} finally {
		session.purchasing = false;
	}
}

export async function checkOrder(orderId: string): Promise<'pending' | 'paid' | 'failed' | null> {
	if (!isTelegram()) return null;
	try {
		const res = await fetch(`/api/purchase/${encodeURIComponent(orderId)}`, {
			headers: authHeaders(),
			cache: 'no-store',
		});
		const data = (await res.json().catch(() => ({}))) as { status?: string } | { error?: string };
		if (!res.ok) return null;
		return (data as { status?: 'pending' | 'paid' | 'failed' }).status ?? null;
	} catch {
		return null;
	}
}

let pollTimer: ReturnType<typeof setTimeout> | null = null;
let pollStartedAt = 0;

/** Опрашивает статус платежа; после оплаты обновляет сессию. */
export function watchOrder(
	orderId: string,
	timeoutMs = 600_000,
	kind: 'subscription' | 'topup' = 'subscription',
	onPaid?: () => void,
): void {
	if (pollTimer) clearTimeout(pollTimer);
	pollStartedAt = Date.now();
	session.pendingOrder = orderId;

	const tick = async () => {
		if (session.pendingOrder !== orderId) return;
		const status = await checkOrder(orderId);

		if (status === 'paid') {
			session.pendingOrder = null;
			haptic('success');
			showToast(
				kind === 'topup'
					? t('wallet.topupPaid')
					: 'Оплата получена — подписка обновлена',
				'check',
			);
			await refreshSession();
			void refreshHistory();
			onPaid?.();
			cleanPaymentQuery();
			return;
		}

		if (status === 'failed') {
			session.pendingOrder = null;
			haptic('error');
			showToast('Платёж не прошёл', 'info');
			cleanPaymentQuery();
			return;
		}

		if (Date.now() - pollStartedAt > timeoutMs) {
			session.pendingOrder = null;
			showToast('Платёж ещё обрабатывается — проверьте позже', 'info');
			return;
		}

		pollTimer = setTimeout(tick, 3_000);
	};

	pollTimer = setTimeout(tick, 2_000);
}

function cleanPaymentQuery(): void {
	try {
		const url = new URL(window.location.href);
		url.searchParams.delete('payment');
		url.searchParams.delete('order');
		url.searchParams.delete('type');
		window.history.replaceState({}, '', url.toString());
	} catch {
		// ignore
	}
}

/** Возврат из Platega: проверяем заказ из query string и запускаем опрос. */
export function handlePaymentReturn(): void {
	if (typeof window === 'undefined') return;
	const params = new SvelteURLSearchParams(window.location.search);
	const order = params.get('order');
	const payment = params.get('payment');
	const kind = params.get('type') === 'topup' ? 'topup' : 'subscription';
	if (payment === 'success' && order) {
		watchOrder(order, 600_000, kind);
	} else if (payment === 'failed') {
		showToast('Оплата отменена или не прошла', 'info');
		cleanPaymentQuery();
	}
}

export async function removeDevice(hwid: string): Promise<boolean> {
	if (!isTelegram()) return false;
	try {
		const res = await fetch(`/api/devices/${encodeURIComponent(hwid)}`, {
			method: 'DELETE',
			headers: authHeaders(),
		});
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		if (session.payload) {
			session.payload.devices = session.payload.devices.filter((device) => device.hwid !== hwid);
		}
		haptic('warning');
		showToast('Устройство отвязано', 'info');
		return true;
	} catch (error) {
		console.error('[session] remove device failed:', error);
		showToast('Не удалось отвязать устройство', 'info');
		return false;
	}
}
