import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { botDbEnabled } from '$lib/server/botdb';
import { panelEnabled } from '$lib/server/panel';

export const GET: RequestHandler = async () =>
	json({
		ok: true,
		service: 'ravaconnect-miniapp',
		botDb: botDbEnabled(),
		panel: panelEnabled(),
		botToken: Boolean(process.env.BOT_TOKEN),
	});
