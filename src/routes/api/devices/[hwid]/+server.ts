import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { authenticate, authError } from '$lib/server/auth';
import { deleteDevice, resolvePanelUser } from '$lib/server/panel';

export const DELETE: RequestHandler = async ({ request, params }) => {
	let init;
	try {
		init = authenticate(request);
	} catch (error) {
		return authError(error);
	}

	try {
		const user = await resolvePanelUser(String(init.user.id));
		if (!user) return json({ error: 'Пользователь не найден в панели' }, { status: 404 });
		await deleteDevice(user.id, params.hwid);
		return json({ ok: true });
	} catch (error) {
		console.error('[api/devices] delete failed:', error);
		return json({ error: 'Не удалось отвязать устройство' }, { status: 502 });
	}
};
