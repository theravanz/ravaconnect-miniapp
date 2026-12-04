import { emptyBundle } from '$lib/empty';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ bundle: emptyBundle() });
