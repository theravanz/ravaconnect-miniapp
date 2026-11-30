/**
 * Глобальный UI-стой (Svelte 5 runes): выпадающее меню и тосты.
 */

interface ToastState {
	id: number;
	message: string;
	icon: 'check' | 'link' | 'info';
}

export const ui = $state({
	menuOpen: false,
	toast: null as ToastState | null,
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
