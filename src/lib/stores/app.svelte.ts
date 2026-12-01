/**
 * Глобальный UI-стой (Svelte 5 runes): выпадающее меню и тосты.
 */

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

export const ui = $state({
        menuOpen: false,
        /** Открыта нижняя шторка (CUSTOM-конструктор): фон уходит вглубь. */
        sheetOpen: false,
        /** Шторка конструктора CUSTOM монтируется в layout вне «глубинного» шелла. */
        customSheetOpen: false,
        /** Модал «все операторы LTE» — тоже вне шелла. */
        operatorsOpen: false,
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
