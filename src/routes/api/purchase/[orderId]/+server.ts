import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { authenticate, authError } from '$lib/server/auth';
import { getPurchaseStatus } from '$lib/server/payments';

export const GET: RequestHandler = async ({ request, params }) => {
	let init;
	try {
		init = authenticate(request);
	} catch (error) {
		return authError(error);
	}

	try {
		const status = await getPurchaseStatus(String(init.user.id), params.orderId);
		if (!status) return json({ error: 'Платёж не найден' }, { status: 404 });
		return json(status, { headers: { 'cache-control': 'no-store' } });
	} catch (error) {
		console.error('[api/purchase/status] failed:', error);
		return json({ error: 'Не удалось проверить платёж' }, { status: 500 });
	}
};
