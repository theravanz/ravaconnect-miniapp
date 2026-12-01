/**
 * Locale-aware formatting for byte counts, dates, and subscription duration.
 */
import { ui } from '$lib/stores/app.svelte';

const LOCALES = { ru: 'ru-RU', en: 'en-US', de: 'de-DE' } as const;

export function formatNumber(value: number): string {
	return new Intl.NumberFormat(LOCALES[ui.language]).format(value);
}

/** day / дня / дней — month / месяца / месяцев — год / года / лет и т.п. */
export function pluralRu(n: number, forms: [string, string, string]): string {
        const abs = Math.abs(n) % 100;
        const last = abs % 10;
        if (abs > 10 && abs < 20) return forms[2];
        if (last > 1 && last < 5) return forms[1];
        if (last === 1) return forms[0];
        return forms[2];
}

function parseDate(value: string | number): Date {
        return typeof value === 'number'
                ? new Date(value)
                : new Date(value.length <= 10 ? `${value}T00:00:00` : value);
}

/** «12,4 ГБ» / «640 МБ» — десятичные ГБ (как в тарифах), с русской запятой, без хвостового нуля. */
export function formatBytes(bytes: number): string {
        const locale = LOCALES[ui.language];
        if (bytes >= 1e9) {
                const gb = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / 1e9);
                return `${gb} ${ui.language === 'ru' ? 'ГБ' : 'GB'}`;
        }
        const mb = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.max(0, bytes / 1e6));
        return `${mb} ${ui.language === 'ru' ? 'МБ' : 'MB'}`;
}

export function formatDayMonth(value: string | number): string {
        const d = parseDate(value);
        return new Intl.DateTimeFormat(LOCALES[ui.language], { day: 'numeric', month: 'long' }).format(d);
}

export function formatFullDate(value: string): string {
        const d = parseDate(value);
        return new Intl.DateTimeFormat(LOCALES[ui.language], {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
        }).format(d);
}

export function formatDayMonthShort(value: string): string {
        const d = parseDate(value);
        return new Intl.DateTimeFormat(LOCALES[ui.language], {
                day: 'numeric',
                month: 'short',
        }).format(d);
}

export function monthShortOf(value: string): string {
        return new Intl.DateTimeFormat(LOCALES[ui.language], { month: 'short' }).format(parseDate(value));
}

export function formatDuration(count: number, unit: 'year' | 'month' | 'day'): string {
        if (ui.language === 'ru') {
                const forms: Record<'year' | 'month' | 'day', [string, string, string]> = {
                        year: ['год', 'года', 'лет'],
                        month: ['месяц', 'месяца', 'месяцев'],
                        day: ['день', 'дня', 'дней'],
                };
                return `${count} ${pluralRu(count, forms[unit])}`;
        }
        if (ui.language === 'de') {
                const units = { year: 'Jahr', month: 'Monat', day: 'Tag' };
                return `${count} ${units[unit]}${count === 1 ? '' : 'e'}`;
        }
        const units = { year: 'year', month: 'month', day: 'day' };
        return `${count} ${units[unit]}${count === 1 ? '' : 's'}`;
}

export function formatExtraDays(count: number): string {
        if (ui.language === 'ru') {
                return `и ещё ${formatDuration(count, 'day')}`;
        }
        if (ui.language === 'de') {
                return `und ${formatDuration(count, 'day')} zusätzlich`;
        }
        return `and ${formatDuration(count, 'day')} more`;
}

/** Split remaining subscription time into a count, unit and optional localized remainder. */
export function expiryDisplay(totalDays: number): {
        value: number;
        word: string;
        extra: string | null;
        extraDays: number;
} {
        const unit: 'year' | 'month' | 'day' =
                totalDays >= 365 ? 'year' : totalDays >= 60 ? 'month' : 'day';
        const unitCount =
                unit === 'year' ? Math.floor(totalDays / 365) : unit === 'month' ? Math.floor(totalDays / 30) : totalDays;
        const rest = totalDays - (unit === 'year' ? unitCount * 365 : unit === 'month' ? unitCount * 30 : unitCount);
        if (totalDays >= 365) {
                return {
                        value: unitCount,
                        word: formatDuration(unitCount, 'year').replace(/^\d+\s*/, ''),
                        extra: rest > 0 ? formatExtraDays(rest) : null,
                        extraDays: rest,
                };
        }
        if (totalDays >= 60) {
                return {
                        value: unitCount,
                        word: formatDuration(unitCount, 'month').replace(/^\d+\s*/, ''),
                        extra: rest > 0 ? formatExtraDays(rest) : null,
                        extraDays: rest,
                };
        }
        return {
                value: unitCount,
                word: formatDuration(unitCount, 'day').replace(/^\d+\s*/, ''),
                extra: null,
                extraDays: 0,
        };
}
