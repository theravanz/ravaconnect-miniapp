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
	/** Для CUSTOM: выбранное число устройств и позиции ползунков. */
	devices?: number;
	trafficIdx?: number;
	lteIdx?: number;
}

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
	toast: null as ToastState | null,
	/** Кнопка покупки над hotbar; null — скрыта. */
	purchase: null as PurchaseCta | null,
});

let toastTimer: ReturnType<typeof setTimeout> | undefined;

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
