<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		icon,
		badge = 'скоро',
		title,
		text,
	}: { icon: Snippet; badge?: string | null; title: string; text: string } = $props();
</script>

<section
	class="animate-rise mt-6 flex flex-col items-center rounded-[28px] border border-line bg-panel px-6 py-12 text-center"
>
	<span class="flex size-14 items-center justify-center rounded-3xl bg-lime/10 text-lime">
		{@render icon()}
	</span>
	{#if badge}
		<span
			class="mt-4 rounded-full bg-lime/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-lime uppercase"
		>
			{badge}
		</span>
	{/if}
	<h2 class="mt-3 text-[17px] font-semibold tracking-tight">{title}</h2>
	<p class="mt-2 max-w-[280px] text-[13.5px] leading-relaxed text-dim">{text}</p>
</section>
