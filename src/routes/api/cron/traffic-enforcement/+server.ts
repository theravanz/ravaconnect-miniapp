import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { enforceSquadTrafficLimits } from '$lib/server/panel';

export const GET: RequestHandler = async ({ request }) => {
	const secret = (process.env.TRAFFIC_ENFORCER_SECRET ?? '').trim();
	if (!secret) return json({ error: 'traffic enforcement is not configured' }, { status: 503 });
	if (request.headers.get('authorization') !== `Bearer ${secret}`) {
		return json({ error: 'unauthorized' }, { status: 401 });
	}

	try {
		const result = await enforceSquadTrafficLimits();
		return json({ ok: true, ...result });
	} catch (error) {
		console.error('[traffic-enforcement] reconcile failed:', (error as Error).message);
		return json({ error: 'traffic enforcement failed' }, { status: 500 });
	}
};
