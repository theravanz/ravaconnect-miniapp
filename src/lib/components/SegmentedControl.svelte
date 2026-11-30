<script lang="ts">
	import { haptic } from '$lib/telegram';

	let {
		options,
		labels,
		value = $bindable(),
	}: { options: string[]; labels: string[]; value: string } = $props();

	const idx = $derived(Math.max(0, options.indexOf(value)));
	const segWidth = $derived(`calc(${100 / options.length}% - 4px)`);
	const segLeft = $derived(`calc(${(100 / options.length) * idx}% + 2px)`);
</script>

<div
	class="relative flex h-8 shrink-0 rounded-full bg-raised p-0.5 ring-1 ring-white/[0.05] ring-inset"
>
	<div
		class="absolute inset-y-0.5 rounded-full bg-lime transition-all duration-300 ease-ios"
		style:width={segWidth}
		style:left={segLeft}
	></div>
	{#each options as option, i (option)}
		<button
			type="button"
			class="relative z-10 flex-1 rounded-full px-3 text-[12.5px] font-semibold transition-colors duration-200 {i ===
			idx
				? 'text-ink'
				: 'text-dim hover:text-fog'}"
			onclick={() => {
				if (option !== value) haptic('light');
				value = option;
			}}
		>
			{labels[i]}
		</button>
	{/each}
</div>
