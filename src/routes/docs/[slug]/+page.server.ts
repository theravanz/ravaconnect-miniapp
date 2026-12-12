import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { renderLegal } from '$lib/legal/render';
import privacyMd from '$lib/legal/privacy-policy.md?raw';
import offerMd from '$lib/legal/user-agreement.md?raw';
import refundMd from '$lib/legal/refund-policy.md?raw';

const DOCS: Record<string, { title: string; description: string; md?: string }> = {
	help: {
		title: 'Помощь',
		description: 'Ответы на частые вопросы, гайды по подключению и контакты поддержки.',
	},
	privacy: {
		title: 'Политика конфиденциальности',
		description: 'Какие данные мы собираем, как храним и обрабатываем.',
		md: privacyMd,
	},
	offer: {
		title: 'Пользовательское соглашение (публичная оферта)',
		description: 'Условия договора оказания услуг в публичной оферте.',
		md: offerMd,
	},
	refund: {
		title: 'Политика возвратов',
		description: 'Условия и порядок возврата средств за подписку.',
		md: refundMd,
	},
};

export const load: PageServerLoad = ({ params }) => {
	const doc = DOCS[params.slug];
	if (!doc) {
		error(404, 'Документ не найден');
	}
	return {
		doc: { title: doc.title, description: doc.description },
		blocks: doc.md ? renderLegal(doc.md) : [],
		slug: params.slug,
	};
};
