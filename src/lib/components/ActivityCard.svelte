<script lang="ts">
	import ActivityGrid from './ActivityGrid.svelte';
	import TrafficChart from './TrafficChart.svelte';
	import SegmentedControl from './SegmentedControl.svelte';
	import { pluralRu } from '$lib/utils/format';
	import type { TrafficPoint } from '$lib/types';

	let { history }: { history: TrafficPoint[] } = $props();

	let view = $state('grid');

	const weeksCount = $derived(Math.max(1, Math.ceil(history.length / 7)));
</script>

<section class="rounded-[28px] border border-line bg-panel p-4">
	<div class="flex items-center justify-between gap-3">
		<div class="min-w-0">
			<h2 class="text-[16px] font-semibold tracking-tight">Активность</h2>
			<p class="mt-0.5 text-[12px] text-dim">
				Трафик за {weeksCount}
				{pluralRu(weeksCount, ['неделю', 'недели', 'недель'])}
			</p>
		</div>
		<SegmentedControl options={['grid', 'chart']} labels={['Сетка', 'График']} bind:value={view} />
	</div>

	<div class="mt-4">
		{#if view === 'grid'}
			<ActivityGrid {history} />
		{:else}
			<TrafficChart {history} />
		{/if}
	</div>
</section>
