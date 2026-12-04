import { emptyBundle } from '$lib/empty';
import type { PageServerLoad } from './$types';

// Реальная подписка приходит из /api/session после проверки Telegram initData.
export const load: PageServerLoad = async () => ({ bundle: emptyBundle() });
