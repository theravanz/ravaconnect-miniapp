/**
 * Русская локализация: склонения, форматы байт и дат.
 * Месяцы заданы явно, чтобы не зависеть от ICU в рантайме Docker-образа.
 */

const MONTHS_GEN = [
        'января',
        'февраля',
        'марта',
        'апреля',
        'мая',
        'июня',
        'июля',
        'августа',
        'сентября',
        'октября',
        'ноября',
        'декабря',
] as const;

const MONTHS_SHORT = [
        'янв',
        'фев',
        'мар',
        'апр',
        'май',
        'июн',
        'июл',
        'авг',
        'сен',
        'окт',
        'ноя',
        'дек',
] as const;

/** day / дня / дней — month / месяца / месяцев — год / года / лет и т.п. */
export function pluralRu(n: number, forms: [string, string, string]): string {
        const abs = Math.abs(n) % 100;
        const last = abs % 10;
        if (abs > 10 && abs < 20) return forms[2];
        if (last > 1 && last < 5) return forms[1];
        if (last === 1) return forms[0];
        return forms[2];
}

const DAY_FORMS: [string, string, string] = ['день', 'дня', 'дней'];

function parseDate(value: string): Date {
        return new Date(value.length <= 10 ? `${value}T00:00:00` : value);
}

/** «12,4 ГБ» / «640 МБ» — десятичные ГБ (как в тарифах), с русской запятой, без хвостового нуля. */
export function formatBytes(bytes: number): string {
        if (bytes >= 1e9) {
                const gb = Math.round((bytes / 1e9) * 10) / 10;
                return `${String(gb).replace('.', ',')} ГБ`;
        }
        return `${Math.max(0, Math.round(bytes / 1e6))} МБ`;
}

/** «6 апреля» */
export function formatDayMonth(value: string): string {
        const d = parseDate(value);
        return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
}

/** «18 июня 2027» */
export function formatFullDate(value: string): string {
        const d = parseDate(value);
        return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`;
}

/** «6 апр» */
export function formatDayMonthShort(value: string): string {
        const d = parseDate(value);
        return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** Короткое название месяца для подписи под сеткой/графиком. */
export function monthShortOf(value: string): string {
        return MONTHS_SHORT[parseDate(value).getMonth()];
}

/** Крупная цифра с корректным склонением: год/года/лет, месяц/месяца/месяцев, день/дня/дней. */
export function expiryDisplay(totalDays: number): {
        value: number;
        word: string;
        extra: string | null;
} {
        if (totalDays >= 365) {
                const years = Math.floor(totalDays / 365);
                const rest = totalDays - years * 365;
                return {
                        value: years,
                        word: pluralRu(years, ['год', 'года', 'лет']),
                        extra: rest > 0 ? `и ещё ${rest} ${pluralRu(rest, DAY_FORMS)}` : null,
                };
        }
        if (totalDays >= 60) {
                const months = Math.floor(totalDays / 30);
                const rest = totalDays - months * 30;
                return {
                        value: months,
                        word: pluralRu(months, ['месяц', 'месяца', 'месяцев']),
                        extra: rest > 0 ? `и ещё ${rest} ${pluralRu(rest, DAY_FORMS)}` : null,
                };
        }
        return {
                value: totalDays,
                word: pluralRu(totalDays, DAY_FORMS),
                extra: null,
        };
}
