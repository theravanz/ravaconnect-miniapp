import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { authenticate, authError } from '$lib/server/auth';
import { BannedError, loadSession } from '$lib/server/bundle';

export const GET: RequestHandler = async ({ request }) => {
	let init;
	try {
		init = authenticate(request);
	} catch (error) {
		return authError(error);
	}

	try {
		const payload = await loadSession(String(init.user.id), init.user);
		return json(payload, { headers: { 'cache-control': 'no-store' } });
	} catch (error) {
		if (error instanceof BannedError) {
			return json({ error: error.message }, { status: 403 });
		}
		console.error('[api/session] failed:', error);
		return json({ error: 'Не удалось загрузить подписку. Попробуйте позже.' }, { status: 500 });
	}
};
