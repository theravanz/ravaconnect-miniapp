<script lang="ts">
	import Bolt from '~icons/ph/lightning-fill';
	import ArrowRight from '~icons/ph/arrow-right';
	import { getWebApp, haptic, openExternal } from '$lib/telegram';
	import { showToast } from '$lib/stores/app.svelte';

	let { url }: { url: string } = $props();

	function connect(): void {
		haptic('medium');
		if (getWebApp()) {
			openExternal(url);
		} else {
			showToast('Демо: в Telegram здесь откроется подключение', 'info');
		}
	}
</script>

<button
	type="button"
	class="tap flex w-full items-center justify-center gap-2.5 rounded-[24px] bg-lime py-4 text-[15.5px] font-semibold text-ink shadow-[0_16px_40px_-14px_rgba(159,232,112,0.55)]"
	onclick={connect}
>
	<Bolt class="size-[19px]" />
	Подключиться
	<ArrowRight class="size-[18px]" />
</button>
