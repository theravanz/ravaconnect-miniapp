/**
 * Пиксельный фон: волны-импульсы, расходящиеся от точки клика
 * (или из конструктора CUSTOM, когда ползунок уходит в максимум).
 */

import { untrack } from 'svelte';

interface Impulse {
        id: number;
        x: number;
        y: number;
        t0: number;
        /** 0…1 — сила вспышки. */
        strength: number;
}

export const pixels = $state({ impulses: [] as Impulse[] });

let nextId = 0;

/** Пустить импульс по фону из точки (координаты viewport, px). */
export function fireImpulse(x: number, y: number, strength = 1): void {
        if (typeof window === 'undefined') return;
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        // мутация вне реактивного контекста: эффекты могут вызывать fireImpulse,
        // и push в $state внутри эффекта зациклил бы его
        untrack(() => {
                pixels.impulses.push({ id: ++nextId, x, y, t0: performance.now(), strength });
                if (pixels.impulses.length > 8) pixels.impulses.splice(0, pixels.impulses.length - 8);
        });
}
