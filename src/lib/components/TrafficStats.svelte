<script lang="ts">
	import SignalBold from '@solar-icons/svelte/bold/signal';
	import PlanetBold from '@solar-icons/svelte/bold/planet';
	import { ui } from '$lib/stores/app.svelte';
	import { t } from '$lib/i18n';
	import { formatBytes } from '$lib/utils/format';
	import type { TrafficPart } from '$lib/types';

	let {
		mobile,
		base,
		blurred = false,
	}: { mobile: TrafficPart; base: TrafficPart; blurred?: boolean } = $props();

	let mounted = $state(false);

	$effect(() => {
		// включаем анимацию заполнения полос после монтирования
		requestAnimationFrame(() => (mounted = true));
	});

	function limit(part: TrafficPart): number | null {
		return part.limitBytes;
	}

	function pct(part: TrafficPart): number {
		const total = limit(part);
		if (total === null) return 100;
		if (total <= 0) return 0;
		return Math.min(100, Math.max(2, Math.round((part.usedBytes / total) * 100)));
	}
</script>

{#snippet tile(part: TrafficPart, title: string, Icon: typeof SignalBold, type: 'mobile' | 'base')}
	{@const totalLimit = limit(part)}
	<button
		type="button"
		class="w-full rounded-[24px] border border-line bg-panel p-4 text-left transition-colors hover:border-lime/25 {blurred
			? 'cursor-default hover:border-line'
			: ''}"
		aria-label={blurred
			? `${title}: информация недоступна`
			: `${title}: ${formatBytes(part.usedBytes)} ${t('traffic.used')}. ${t('traffic.openDetails')}`}
		disabled={blurred}
		onclick={() => (ui.trafficSheet = { type, part })}
	>
		<div class="flex items-center gap-2.5">
			<span
				class="flex size-8 shrink-0 items-center justify-center rounded-xl bg-lime/10 text-lime"
			>
				<Icon class="size-[17px]" />
			</span>
			<p class="text-[13px] font-medium text-dim">{title}</p>
		</div>
		<div class:blur-sm={blurred} class:select-none={blurred}>
			<p class="mt-3.5 font-display text-[17px] font-semibold tracking-tight">
				{formatBytes(part.usedBytes)}
				<span class="font-sans text-[12px] font-normal text-faint">
					{t('traffic.of')}
					{totalLimit !== null ? formatBytes(totalLimit) : t('common.noLimit')}
				</span>
			</p>
			<div class="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
				<div
					class="h-full rounded-full bg-gradient-to-r from-lime/55 to-lime transition-[width] duration-[900ms] ease-ios"
					style:width={mounted ? `${pct(part)}%` : '0%'}
				></div>
			</div>
			<p class="mt-2 text-[10px] text-faint">{t('traffic.more')}</p>
		</div>
	</button>
{/snippet}

<section class="grid grid-cols-2 gap-3" aria-label={t('traffic.usage')}>
	{@render tile(mobile, t('traffic.mobile'), SignalBold, 'mobile')}
	{@render tile(base, t('traffic.base'), PlanetBold, 'base')}
</section>
