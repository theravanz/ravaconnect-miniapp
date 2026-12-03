/**
 * Актуальный каталог тарифов мини-приложения.
 *
 * Стартует со значений по умолчанию, затем заменяется данными из базы бота
 * (приходит в /api/session). Сервер всё равно пересчитывает сумму по БД,
 * поэтому store нужен только для отображения актуальных цен в интерфейсе.
 */

import { DEFAULT_CATALOG, type TariffCatalog } from '$lib/tariffs';

export const catalog = $state<{ data: TariffCatalog }>({ data: DEFAULT_CATALOG });

export function setCatalog(data: TariffCatalog | null | undefined): void {
	if (!data) return;
	catalog.data = data;
}
