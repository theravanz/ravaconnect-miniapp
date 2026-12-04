/**
 * Каталог тарифов и прайс-логика.
 *
 * Значения по умолчанию совпадают с сидами бота. Актуальные цены, лимиты
 * устройств и трафика приходят из базы бота (`miniapp_tariffs`) и
 * подставляются в интерфейс через `catalog` store. Сервер всегда считает
 * сумму по данным из БД, поэтому правки в админке бота сразу влияют на цену.
 *
 * Правила выгоды (по ТЗ):
 *  - покупка более чем на месяц даёт скидку, чем дольше — тем она больше;
 *  - чем дороже тариф — тем больше выгода, при этом у PRO она максимальная,
 *    у ULTRA — чуть меньше («а то жирно будет»);
 *  - выгода у CUSTOM растёт вместе с ценой сборки; на максимуме сборки
 *    она наибольшая;
 *  - в UI показываем выгоду в рублях, проценты — чуть правее.
 */

import { formatDuration } from './utils/format';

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

export interface CustomStep {
	/** Подпись на ползунке. */
	label: string;
	/** ГБ. null — безлимит/нет LTE. */
	gb: number | null;
	/** Надбавка к базовой цене, ₽/мес. */
	add: number;
}

export interface CustomTariff {
	/** Базовая цена сборки, ₽/мес. */
	base: number;
	traffic: CustomStep[];
	lte: CustomStep[];
	/** Максимум устройств в сборке. */
	deviceMax: number;
	/** Доплата за каждое устройство сверх первого, ₽/мес. */
	devicePrice: number;
	/** Сколько серверов входит в сборку. */
	servers: number;
}

export interface TariffCatalog {
	plans: Record<Exclude<PlanId, 'CUSTOM'>, PlanInfo>;
	custom: CustomTariff;
}

/* ─────────────────────── Значения по умолчанию ─────────────────────── */

export const DEFAULT_TRAFFIC: CustomStep[] = [
	{ label: '50', gb: 50, add: 0 },
	{ label: '100', gb: 100, add: 50 },
	{ label: '250', gb: 250, add: 135 },
	{ label: '500', gb: 500, add: 235 },
	{ label: '1 ТБ', gb: 1024, add: 345 },
	{ label: '∞', gb: null, add: 480 },
];

export const DEFAULT_LTE: CustomStep[] = [
	{ label: '0', gb: 0, add: 0 },
	{ label: '10', gb: 10, add: 45 },
	{ label: '25', gb: 25, add: 105 },
	{ label: '50', gb: 50, add: 180 },
	{ label: '75', gb: 75, add: 255 },
	{ label: '100', gb: 100, add: 315 },
	{ label: '150', gb: 150, add: 475 },
	{ label: '200', gb: 200, add: 630 },
];

export const DEFAULT_CATALOG: TariffCatalog = {
	plans: {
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
	},
	custom: {
		base: 199,
		traffic: DEFAULT_TRAFFIC,
		lte: DEFAULT_LTE,
		deviceMax: 10,
		devicePrice: 10,
		servers: 9,
	},
};

export const iconTransforms: Record<string, string> = {
	LITE: 'rotate-[-10deg] translate-x-3 scale-95', 
	BASIC: 'rotate-[10deg] translate-x-4 scale-95', 
	PRO: 'rotate-[-13deg] translate-x-8.5 scale-90',  
	ULTRA: 'rotate-[12deg] translate-x-9 scale-90',  
	CUSTOM: 'rotate-[-12deg] translate-x-7 translate-y-3 scale-95',

};


/* ─────────────────────────── Длительность ─────────────────────────── */

export function durationLabel(months: DurationMonths): string {
	return formatDuration(months, 'month');
}

/**
 * Доля скидки (0…1) для тарифа при заданной длительности.
 * Для CUSTOM доля растёт вместе с ценой сборки (от базовой до максимальной).
 */
function discountRate(
	planId: PlanId,
	months: DurationMonths,
	monthly: number,
	range: { min: number; max: number },
): number {
	if (months === 1) return 0;

	const FIXED: Record<Exclude<PlanId, 'CUSTOM'>, Record<3 | 6 | 12, number>> = {
		LITE: { 3: 0.02, 6: 0.04, 12: 0.08 },
		BASIC: { 3: 0.04, 6: 0.08, 12: 0.12 },
		PRO: { 3: 0.05, 6: 0.1, 12: 0.16 },
		ULTRA: { 3: 0.045, 6: 0.09, 12: 0.14 },
	};

	if (planId !== 'CUSTOM') return FIXED[planId][months];

	const span = Math.max(1, range.max - range.min);
	const t = Math.min(1, Math.max(0, (monthly - range.min) / span));
	const byMonths: Record<3 | 6 | 12, number> = {
		3: 0.02 + 0.03 * t,
		6: 0.04 + 0.06 * t,
		// 0.08 + 0.14933: максимальная скидка на самой дорогой сборке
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

export function planPricing(
	monthly: number,
	planId: PlanId,
	months: DurationMonths,
	range: { min: number; max: number } = customRange(DEFAULT_CATALOG.custom),
): Pricing {
	const full = monthly * months;
	const rate = discountRate(planId, months, monthly, range);
	const benefit = Math.round(full * rate);
	return { full, benefit, total: full - benefit, rate };
}

/* ─────────────────────────── CUSTOM-сборка ─────────────────────────── */

/** Границы сборки CUSTOM — от базы до максимума, ₽/мес. */
export function customRange(custom: CustomTariff): { min: number; max: number } {
	const trafficAdd = custom.traffic[custom.traffic.length - 1]?.add ?? 0;
	const lteAdd = custom.lte[custom.lte.length - 1]?.add ?? 0;
	const devicesAdd = Math.max(0, custom.deviceMax - 1) * custom.devicePrice;
	return { min: custom.base, max: custom.base + trafficAdd + lteAdd + devicesAdd };
}

/** Цена сборки за месяц. */
export function customMonthly(
	custom: CustomTariff,
	trafficIdx: number,
	lteIdx: number,
	devices: number,
): number {
	const traffic = custom.traffic[Math.min(trafficIdx, custom.traffic.length - 1)];
	const lte = custom.lte[Math.min(lteIdx, custom.lte.length - 1)];
	const devicesAdd = Math.max(0, devices - 1) * custom.devicePrice;
	return custom.base + traffic.add + lte.add + devicesAdd;
}

/** Является ли сборка «на максимуме» (для анимаций переливания). */
export function customIsMax(
	custom: CustomTariff,
	trafficIdx: number,
	lteIdx: number,
	devices: number,
): boolean {
	return (
		trafficIdx === custom.traffic.length - 1 &&
		lteIdx === custom.lte.length - 1 &&
		devices >= custom.deviceMax
	);
}

/* ─────────────────── Совместимость со старым кодом ─────────────────── */

/** @deprecated используйте `catalog.data.plans`. */
export const PLANS = DEFAULT_CATALOG.plans;
/** @deprecated используйте `customRange(catalog.data.custom)`. */
export const CUSTOM_RANGE = customRange(DEFAULT_CATALOG.custom);
/** @deprecated используйте `catalog.data.custom.traffic`. */
export const CUSTOM_TRAFFIC = DEFAULT_CATALOG.custom.traffic;
/** @deprecated используйте `catalog.data.custom.lte`. */
export const CUSTOM_LTE = DEFAULT_CATALOG.custom.lte;
/** @deprecated используйте `catalog.data.custom.deviceMax`. */
export const CUSTOM_DEVICE_MAX = DEFAULT_CATALOG.custom.deviceMax;
/** @deprecated используйте `catalog.data.custom.devicePrice`. */
export const CUSTOM_DEVICE_PRICE = DEFAULT_CATALOG.custom.devicePrice;
/** @deprecated используйте `catalog.data.custom.servers`. */
export const CUSTOM_SERVERS = DEFAULT_CATALOG.custom.servers;
