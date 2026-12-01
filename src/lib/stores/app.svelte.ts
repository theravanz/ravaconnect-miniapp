/**
 * Глобальный UI-стой (Svelte 5 runes): выпадающее меню и тосты.
 */

import type { DurationMonths, PlanId } from '$lib/tariffs';
import type { TrafficPart } from '$lib/types';

/**
 * Плавающая кнопка действия над нижним меню (например «Купить PRO»).
 * Рендерится в BottomBar — вне «глубинного» шелла с transform, поэтому
 * position: fixed работает честно и кнопка привязана к экрану, как и hotbar.
 */
export interface PurchaseCta {
	/** Ключ (id тарифа) — для анимации смены содержимого. */
	id: string;
	title: string;
	subtitle: string;
	/** Сумма справа на кнопке, уже отформатированная. */
	price?: string;
	action: () => void;
	dismiss: () => void;
}

interface ToastState {
	id: number;
	message: string;
	icon: 'check' | 'link' | 'info';
}

export interface PurchaseSheetState {
	mode: 'buy' | 'upgrade' | 'renew';
	planId: PlanId;
	months: DurationMonths;
	currentPlanId?: PlanId | null;
	monthly?: number;
}

export type PaymentMethod = 'card' | 'sbp' | 'stars' | 'crypto';
export type Language = 'ru' | 'en' | 'de';
export type Theme = 'system' | 'dark' | 'light';

export interface WalletTransaction {
	id: string;
	title: string;
	amount: number;
	kind: 'topup' | 'subscription' | 'referral';
	status: 'completed' | 'pending';
	date: number;
}

export interface AppDevice {
	id: string;
	name: string;
	platform: string;
	lastActive: string;
}

export interface PendingPayment {
	id: string;
	amount: number;
	title: string;
	method: PaymentMethod;
	status: 'pending';
}

export interface TrafficDetail {
	type: 'mobile' | 'base';
	part: TrafficPart;
}

export const ui = $state({
	menuOpen: false,
	notificationsOpen: false,
	unreadNotifications: 2,
	/** Открыта нижняя шторка (CUSTOM-конструктор): фон уходит вглубь. */
	sheetOpen: false,
	/** Шторка конструктора CUSTOM монтируется в layout вне «глубинного» шелла. */
	customSheetOpen: false,
	/** Модал «все операторы LTE» — тоже вне шелла. */
	operatorsOpen: false,
	/** Контекст единственной глобальной шторки покупки/апгрейда. */
	purchaseSheet: null as PurchaseSheetState | null,
	trafficSheet: null as TrafficDetail | null,
	balance: 741,
	extraTrafficGb: 0,
	extraDeviceSlots: 0,
	language: 'ru' as Language,
	theme: 'dark' as Theme,
	notificationsEnabled: true,
	transactions: [
		{
			id: 'seed-topup',
			title: 'seedTopup',
			amount: 1500,
			kind: 'topup',
			status: 'completed',
			date: Date.now() - 2 * 86_400_000,
		},
		{
			id: 'seed-subscription',
			title: 'seedSubscription',
			amount: -999,
			kind: 'subscription',
			status: 'completed',
			date: Date.now() - 86_400_000,
		},
		{
			id: 'seed-referral',
			title: 'seedReferral',
			amount: 240,
			kind: 'referral',
			status: 'completed',
			date: Date.now(),
		},
	] as WalletTransaction[],
	devices: [
		{ id: 'iphone', name: 'iPhone 15 Pro', platform: 'iOS', lastActive: 'now' },
		{ id: 'macbook', name: 'MacBook Air', platform: 'macOS', lastActive: 'today-12:40' },
		{ id: 'ipad', name: 'iPad Air', platform: 'iPadOS', lastActive: 'yesterday' },
	] as AppDevice[],
	pendingPayment: null as PendingPayment | null,
	toast: null as ToastState | null,
	/** Кнопка покупки над hotbar; null — скрыта. */
	purchase: null as PurchaseCta | null,
});

let toastTimer: ReturnType<typeof setTimeout> | undefined;
let transactionSequence = 0;
const PENDING_PAYMENT_KEY = 'lime-pending-payment';

export function addWalletTransaction(transaction: Omit<WalletTransaction, 'id' | 'date'>): void {
	ui.transactions.unshift({
		...transaction,
		id: `wallet-${Date.now()}-${++transactionSequence}`,
		date: Date.now(),
	});
}

export function chargeBalance(
	amount: number,
	title: string,
	kind: WalletTransaction['kind'] = 'subscription',
): boolean {
	if (amount <= 0 || ui.balance < amount) return false;
	ui.balance -= amount;
	addWalletTransaction({ title, amount: -amount, kind, status: 'completed' });
	return true;
}

function isPendingPayment(value: unknown): value is PendingPayment {
	if (typeof value !== 'object' || value === null) return false;
	const payment = value as Record<string, unknown>;
	return (
		typeof payment['id'] === 'string' &&
		typeof payment['amount'] === 'number' &&
		typeof payment['title'] === 'string' &&
		typeof payment['method'] === 'string' &&
		['card', 'sbp', 'stars', 'crypto'].includes(payment['method']) &&
		payment['status'] === 'pending'
	);
}

export function savePendingPayment(payment: PendingPayment | null): void {
	ui.pendingPayment = payment;
	if (typeof window === 'undefined') return;

	try {
		if (payment) window.sessionStorage.setItem(PENDING_PAYMENT_KEY, JSON.stringify(payment));
		else window.sessionStorage.removeItem(PENDING_PAYMENT_KEY);
	} catch (error) {
		console.error('[wallet] не удалось сохранить статус платежа:', error);
	}
}

export function restorePendingPayment(): void {
	if (typeof window === 'undefined') return;

	try {
		const raw = window.sessionStorage.getItem(PENDING_PAYMENT_KEY);
		if (!raw) return;
		const payment: unknown = JSON.parse(raw);
		if (!isPendingPayment(payment)) {
			console.error('[wallet] сохранён некорректный статус платежа');
			return;
		}
		ui.pendingPayment = payment;
	} catch (error) {
		console.error('[wallet] не удалось восстановить статус платежа:', error);
	}
}

export function showToast(message: string, icon: ToastState['icon'] = 'check'): void {
	ui.toast = { id: Date.now(), message, icon };
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => {
		ui.toast = null;
	}, 2400);
}

export function toggleMenu(): void {
	ui.menuOpen = !ui.menuOpen;
}

export function closeMenu(): void {
	ui.menuOpen = false;
}
