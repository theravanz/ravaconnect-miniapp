/**
 * Каталог тарифов и прайс-логика.
 *
 * Правила выгоды (по ТЗ):
 *  - покупка более чем на месяц даёт скидку, чем дольше — тем она больше;
 *  - чем дороже тариф — тем больше выгода, при этом у PRO она максимальная,
 *    у ULTRA — чуть меньше («а то жирно будет»);
 *  - выгода у CUSTOM растёт вместе с ценой сборки; на максимуме (1 599 ₽/мес)
 *    за 12 месяцев выгода составляет ровно 4 400 ₽;
 *  - в UI показываем выгоду в рублях, проценты — чуть правее.
 */

import { pluralRu } from './utils/format';

export type PlanId = 'LITE' | 'BASIC' | 'PRO' | 'ULTRA' | 'CUSTOM';
export type DurationMonths = 1 | 3 | 6 | 12;

export interface PlanInfo {
        id: PlanId;
        /** Цена за месяц, ₽. */
        monthly: number;
        /** Базовый трафик, ГБ. null — безлимит. */
        baseGb: number | null;
        /** LTE-трафик, ГБ. null — LTE нет. */
        lteGb: number | null;
        devices: number;
        servers: number;
        /** Дополнительная строка тарифа (например, «+ бонусные»). */
        bonus?: string;
        /** Картинка тарифа в /static/tariffs. */
        image: string;
}

export const PLANS: Record<Exclude<PlanId, 'CUSTOM'>, PlanInfo> = {
        LITE: {
                id: 'LITE',
                monthly: 10,
                baseGb: 55,
                lteGb: null,
                devices: 1,
                servers: 1,
                image: '/tariffs/lite.png',
        },
        BASIC: {
                id: 'BASIC',
                monthly: 199,
                baseGb: 250,
                lteGb: 25,
                devices: 2,
                servers: 9,
                image: '/tariffs/basic.png',
        },
        PRO: {
                id: 'PRO',
                monthly: 249,
                baseGb: 500,
                lteGb: 50,
                devices: 4,
                servers: 9,
                image: '/tariffs/pro.png',
        },
        ULTRA: {
                id: 'ULTRA',
                monthly: 299,
                baseGb: null,
                lteGb: 75,
                devices: 6,
                servers: 9,
                bonus: '+ бонусные',
                image: '/tariffs/ultra.png',
        },
};

/** Границы сборки CUSTOM — от и до, ₽/мес. */
export const CUSTOM_RANGE = { min: 199, max: 1599 };

/* ─────────────────────────── Длительность ─────────────────────────── */

export function durationLabel(months: DurationMonths): string {
        return `${months} ${pluralRu(months, ['месяц', 'месяца', 'месяцев'])}`;
}

/**
 * Доля скидки (0…1) для тарифа при заданной длительности.
 * Для CUSTOM доля растёт вместе с ценой сборки (от базовой до максимальной).
 */
function discountRate(planId: PlanId, months: DurationMonths, monthly: number): number {
        if (months === 1) return 0;

        const FIXED: Record<Exclude<PlanId, 'CUSTOM'>, Record<3 | 6 | 12, number>> = {
                LITE: { 3: 0.02, 6: 0.04, 12: 0.08 },
                BASIC: { 3: 0.04, 6: 0.08, 12: 0.12 },
                PRO: { 3: 0.05, 6: 0.1, 12: 0.16 },
                ULTRA: { 3: 0.045, 6: 0.09, 12: 0.14 },
        };

        if (planId !== 'CUSTOM') return FIXED[planId][months];

        const t = Math.min(1, Math.max(0, (monthly - CUSTOM_RANGE.min) / (CUSTOM_RANGE.max - CUSTOM_RANGE.min)));
        const byMonths: Record<3 | 6 | 12, number> = {
                3: 0.02 + 0.03 * t,
                6: 0.04 + 0.06 * t,
                // 0.08 + 0.14933: на максимуме даёт ровно 4 400 ₽ выгоды за 12 месяцев
                12: 0.08 + 0.14933 * t,
        };
        return byMonths[months];
}

interface Pricing {
        /** Полная сумма без скидки. */
        full: number;
        /** Скидка в рублях (то, что показываем как «выгода»). */
        benefit: number;
        /** Итог к оплате за весь период. */
        total: number;
        /** Доля скидки 0…1 (проценты рядом с выгодой). */
        rate: number;
}

export function planPricing(monthly: number, planId: PlanId, months: DurationMonths): Pricing {
        const full = monthly * months;
        const rate = discountRate(planId, months, monthly);
        const benefit = Math.round(full * rate);
        return { full, benefit, total: full - benefit, rate };
}

/* ─────────────────────────── CUSTOM-сборка ─────────────────────────── */

interface CustomStep {
        /** Подпись на ползунке. */
        label: string;
        /** ГБ. null — безлимит. */
        gb: number | null;
        /** Надбавка к базовой цене, ₽/мес. */
        add: number;
}

/** Ползунок «Трафик в месяц»: 50 / 100 / 250 / 500 / 1 ТБ / ∞. */
export const CUSTOM_TRAFFIC: CustomStep[] = [
        { label: '50', gb: 50, add: 0 },
        { label: '100', gb: 100, add: 50 },
        { label: '250', gb: 250, add: 135 },
        { label: '500', gb: 500, add: 235 },
        { label: '1 ТБ', gb: 1024, add: 345 },
        { label: '∞', gb: null, add: 480 },
];

/** Ползунок «LTE»: 0 / 10 / 25 / 50 / 75 / 100 / 150 / 200. */
export const CUSTOM_LTE: CustomStep[] = [
        { label: '0', gb: 0, add: 0 },
        { label: '10', gb: 10, add: 45 },
        { label: '25', gb: 25, add: 105 },
        { label: '50', gb: 50, add: 180 },
        { label: '75', gb: 75, add: 255 },
        { label: '100', gb: 100, add: 315 },
        { label: '150', gb: 150, add: 475 },
        { label: '200', gb: 200, add: 630 },
];

export const CUSTOM_DEVICE_MAX = 30;
/** Каждое устройство сверх первого, ₽/мес. */
export const CUSTOM_DEVICE_PRICE = 10;
/** В CUSTOM входят все серверы панели. */
export const CUSTOM_SERVERS = 9;

/** Цена сборки за месяц. */
export function customMonthly(trafficIdx: number, lteIdx: number, devices: number): number {
        const traffic = CUSTOM_TRAFFIC[Math.min(trafficIdx, CUSTOM_TRAFFIC.length - 1)];
        const lte = CUSTOM_LTE[Math.min(lteIdx, CUSTOM_LTE.length - 1)];
        const devicesAdd = Math.max(0, devices - 1) * CUSTOM_DEVICE_PRICE;
        return 199 + traffic.add + lte.add + devicesAdd;
}

/** Является ли сборка «на максимуме» (для анимаций переливания). */
export function customIsMax(trafficIdx: number, lteIdx: number, devices: number): boolean {
        return (
                trafficIdx === CUSTOM_TRAFFIC.length - 1 &&
                lteIdx === CUSTOM_LTE.length - 1 &&
                devices >= CUSTOM_DEVICE_MAX
        );
}
