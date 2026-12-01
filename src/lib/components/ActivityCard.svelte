<script lang="ts">
	import ActivityGrid from './ActivityGrid.svelte';
	import TrafficChart from './TrafficChart.svelte';
	import Grid2x2Bold from '@solar-icons/svelte/bold/grid-2x2';
	import GraphUpBold from '@solar-icons/svelte/bold/graph-up';
	import { formatBytes } from '$lib/utils/format';
	import { t } from '$lib/i18n';
	import type { TrafficPoint } from '$lib/types';

	let { history }: { history: TrafficPoint[] } = $props();

	let view = $state('grid');
	let rangeDays = $state(90);

	const visibleHistory = $derived(history.slice(-rangeDays));
	const weeksCount = $derived(Math.max(1, Math.ceil(visibleHistory.length / 7)));
	const totalBytes = $derived(visibleHistory.reduce((total, point) => total + point.bytes, 0));
	const averageBytes = $derived(totalBytes / Math.max(1, visibleHistory.length));
	const peakBytes = $derived(Math.max(0, ...visibleHistory.map((point) => point.bytes)));
</script>

<section class="rounded-[28px] border border-line bg-panel p-4">
	<div class="flex items-center justify-between gap-3">
		<div class="min-w-0">
			<h2 class="text-[16px] font-semibold tracking-tight">{t('activity.title')}</h2>
			<p class="mt-0.5 text-[12px] text-dim">
				{t('activity.weeks', { count: weeksCount })}
			</p>
		</div>
		<div class="flex shrink-0 rounded-xl bg-white/[0.04] p-1" role="group" 		aria-label={t('activity.viewMode')}>
			<button
				type="button"
				class="flex size-9 items-center justify-center rounded-lg transition-colors {view === 'grid'
					? 'bg-lime/15 text-lime'
					: 'text-faint'}"
				aria-label={t('activity.grid')}
				aria-pressed={view === 'grid'}
				onclick={() => (view = 'grid')}
			>
				<Grid2x2Bold class="size-[18px]" />
			</button>
			<button
				type="button"
				class="flex size-9 items-center justify-center rounded-lg transition-colors {view === 'chart'
					? 'bg-lime/15 text-lime'
					: 'text-faint'}"
				aria-label={t('activity.chart')}
				aria-pressed={view === 'chart'}
				onclick={() => (view = 'chart')}
			>
				<GraphUpBold class="size-[18px]" />
			</button>
		</div>
	</div>

	<div class="mt-4 flex items-center justify-between gap-2" aria-label={t('activity.period')}>
		{#each [7, 30, 90] as days (days)}
			<button
				type="button"
				class="tap-sm flex-1 rounded-xl py-2 text-[11px] font-semibold transition-colors {rangeDays === days
					? 'bg-white/[0.08] text-fog'
					: 'text-faint'}"
				aria-pressed={rangeDays === days}
				onclick={() => (rangeDays = days)}
			>
				{t('activity.rangeDays', { count: days })}
			</button>
		{/each}
	</div>

	<div class="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.025] px-3 py-3">
		<div class="min-w-0">
			<p class="text-[9px] font-medium text-faint">{t('activity.total')}</p>
			<p class="mt-1 truncate text-[12px] font-semibold text-fog">{formatBytes(totalBytes)}</p>
		</div>
		<div class="min-w-0 border-x border-white/[0.06] px-2">
			<p class="text-[9px] font-medium text-faint">{t('activity.average')}</p>
			<p class="mt-1 truncate text-[12px] font-semibold text-fog">{formatBytes(averageBytes)}</p>
		</div>
		<div class="min-w-0 text-right">
			<p class="text-[9px] font-medium text-faint">{t('activity.peak')}</p>
			<p class="mt-1 truncate text-[12px] font-semibold text-lime">{formatBytes(peakBytes)}</p>
		</div>
	</div>

	<div class="mt-4">
		{#if view === 'grid'}
			<ActivityGrid history={visibleHistory} />
		{:else}
			<TrafficChart history={visibleHistory} />
		{/if}
	</div>
</section>
