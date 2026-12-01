import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

const DOCS: Record<string, { title: string; description: string }> = {
	help: {
		title: 'Помощь',
		description: 'Ответы на частые вопросы, гайды по подключению и контакты поддержки.',
	},
	privacy: {
		title: 'Политика конфиденциальности',
		description: 'Какие данные мы собираем, как храним и обрабатываем.',
	},
	offer: {
		title: 'Публичная оферта',
		description: 'Условия договора оказания услуг в публичной оферте.',
	},
	refund: {
		title: 'Политика возврата',
		description: 'Условия и порядок возврата средств за подписку.',
	},
};

export const load: PageServerLoad = ({ params }) => {
	const doc = DOCS[params.slug];
	if (!doc) {
		error(404, 'Документ не найден');
	}
	return { doc, slug: params.slug };
};
