<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { backOut } from 'svelte/easing';
	import { ui } from '$lib/stores/app.svelte';
	import CheckCircleFill from '~icons/ph/check-circle-fill';
	import LinkSimple from '~icons/ph/link-simple-horizontal';
	import Info from '~icons/ph/info';

	const icons = {
		check: CheckCircleFill,
		link: LinkSimple,
		info: Info,
	} as const;

	const Icon = $derived(ui.toast ? icons[ui.toast.icon] : icons.info);
</script>

{#if ui.toast}
	{#key ui.toast.id}
		<div
			class="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+96px)] z-[70] flex justify-center px-6"
			in:fly={{ y: 18, duration: 320, easing: backOut }}
			out:fade={{ duration: 160 }}
		>
			<div class="glass flex items-center gap-2 rounded-full px-4 py-2.5 shadow-2xl">
				<Icon class="size-[17px] text-lime" />
				<span class="text-[13px] font-medium text-fog">{ui.toast.message}</span>
			</div>
		</div>
	{/key}
{/if}
