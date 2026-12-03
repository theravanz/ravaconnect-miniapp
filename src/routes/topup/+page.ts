import { redirect } from '@sveltejs/kit';

/**
 * Отдельного баланса в мини-приложении нет: подписка оплачивается
 * напрямую через Platega на странице тарифов. Старые ссылки ведут туда.
 */
export const load = () => {
	throw redirect(308, '/tariffs');
};
