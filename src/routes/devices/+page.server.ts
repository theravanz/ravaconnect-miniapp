import { getBundle } from '$lib/server/remnawave';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ bundle: await getBundle() });
