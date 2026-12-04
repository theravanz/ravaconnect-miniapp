import { emptyBundle } from '$lib/empty';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const bundle = emptyBundle();
	return { currentPlan: bundle.plan, expiresAt: bundle.expiresAt };
};
