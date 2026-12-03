import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { authenticate, authError } from '$lib/server/auth';
import { getPayments } from '$lib/server/botdb';

export const GET: RequestHandler = async ({ request }) => {
	let init;
	try {
		init = authenticate(request);
	} catch (error) {
		return authError(error);
	}

	try {
		const rows = await getPayments(String(init.user.id));
		return json(
			{
				items: rows.map((row) => ({
					id: String(row.id),
					orderId: row.order_id,
					amount: Number(row.amount),
					kind: row.kind,
					status: row.status,
					createdAt: new Date(Number(row.created_at_ms)).toISOString(),
					meta: row.meta,
				})),
			},
			{ headers: { 'cache-control': 'no-store' } },
		);
	} catch (error) {
		console.error('[api/history] failed:', error);
		return json({ error: 'Не удалось загрузить историю' }, { status: 500 });
	}
};
