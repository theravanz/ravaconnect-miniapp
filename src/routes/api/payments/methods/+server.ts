import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { listPaymentProviders } from '$lib/server/payments/service';

export const GET: RequestHandler = async () => {
	const providers = await listPaymentProviders();
	return json({ providers }, { headers: { 'cache-control': 'no-store' } });
};
