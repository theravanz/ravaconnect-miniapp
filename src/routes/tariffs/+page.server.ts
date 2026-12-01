import { getBundle } from '$lib/server/remnawave';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
        const bundle = await getBundle();
        return { currentPlan: bundle.plan, expiresAt: bundle.expiresAt };
};
