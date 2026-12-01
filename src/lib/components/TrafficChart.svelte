<script lang="ts">
	import { formatBytes, formatDayMonthShort } from '$lib/utils/format';
	import { t } from '$lib/i18n';
	import type { TrafficPoint } from '$lib/types';

	let { history }: { history: TrafficPoint[] } = $props();

	const STEP = 6;
	const H = 150;

	let scroller = $state<HTMLDivElement | null>(null);
	let selectedIndex = $state<number | null>(null);

	/* по умолчанию показываем самые свежие дни (правый край) */
	$effect(() => {
		if (scroller) scroller.scrollLeft = scroller.scrollWidth;
	});

	const width = $derived(history.length * STEP);
	const max = $derived(Math.max(1, ...history.map((p) => p.bytes)));
	const points = $derived(
		history.map((p, i) => ({
			x: i * STEP + STEP / 2,
			y: H - 26 - (p.bytes / max) * (H - 64),
		})),
	);
	const lastPoint = $derived(points.at(-1) ?? null);
	const selectedPoint = $derived(
		selectedIndex === null ? points.at(-1) : (points[selectedIndex] ?? points.at(-1)),
	);
	const selectedDay = $derived(
		selectedIndex === null ? history.at(-1) : (history[selectedIndex] ?? history.at(-1)),
	);

	/** Плавная кривая (Catmull-Rom -> кубические Безье) */
	function smoothPath(pts: { x: number; y: number }[]): string {
		if (!pts.length) return '';
		if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
		let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
		for (let i = 0; i < pts.length - 1; i++) {
			const p0 = pts[i - 1] ?? pts[i];
			const p1 = pts[i];
			const p2 = pts[i + 1];
			const p3 = pts[i + 2] ?? p2;
			const c1x = p1.x + (p2.x - p0.x) / 6;
			const c1y = p1.y + (p2.y - p0.y) / 6;
			const c2x = p2.x - (p3.x - p1.x) / 6;
			const c2y = p2.y - (p3.y - p1.y) / 6;
			d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
		}
		return d;
	}

	const linePath = $derived(smoothPath(points));
	const areaPath = $derived(
		lastPoint
			? `${linePath} L ${lastPoint.x.toFixed(2)} ${H - 14} L ${points[0].x.toFixed(2)} ${H - 14} Z`
			: '',
	);

	const axisLabels = $derived(
		history
			.map((p, i) => ({ date: p.date, x: i * STEP + STEP / 2, show: i % 14 === 0 }))
			.filter((l) => l.show)
			.map((l) => ({ x: l.x, label: formatDayMonthShort(l.date) })),
	);
</script>

{#if !history.length}
	<p class="py-10 text-center text-[13px] text-dim">{t('traffic.noHistory')}</p>
{:else}
	<div class="overflow-x-auto" bind:this={scroller}>
		<svg
			viewBox="0 0 {width} {H}"
			{width}
			height={H}
			class="min-w-full"
			role="img"
			aria-label={t('activity.chartAria')}
		>
			<defs>
				<linearGradient id="lime-area" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color="#9fe870" stop-opacity="0.3"></stop>
					<stop offset="100%" stop-color="#9fe870" stop-opacity="0"></stop>
				</linearGradient>
			</defs>

			<!-- базовые линии -->
			{#each [H - 26, H / 2 + 8, H - 14] as gy (gy)}
				<line
					x1="0"
					x2={width}
					y1={gy}
					y2={gy}
					stroke="rgba(255,255,255,0.05)"
					stroke-dasharray="3 5"
				></line>
			{/each}

			<path d={areaPath} fill="url(#lime-area)" class="chart-area"></path>
			<path
				d={linePath}
				fill="none"
				stroke="#9fe870"
				stroke-width="2.2"
				stroke-linecap="round"
				class="chart-line"
			></path>

			{#each points as point, i (i)}
				<circle
					cx={point.x}
					cy={point.y}
					r="7"
					fill="transparent"
					class="cursor-pointer"
					tabindex="0"
					role="button"
					aria-label="{history[i].date}: {formatBytes(history[i].bytes)}"
					onpointerdown={() => (selectedIndex = i)}
					onkeydown={(event) => {
						if (event.key === 'Enter' || event.key === ' ') {
							event.preventDefault();
							selectedIndex = i;
						}
					}}
				></circle>
			{/each}

			{#if selectedPoint}
				<circle cx={selectedPoint.x} cy={selectedPoint.y} r="10" fill="#9fe870" opacity="0.18"></circle>
				<circle cx={selectedPoint.x} cy={selectedPoint.y} r="3.5" fill="#c9f9a2"></circle>
			{/if}

			{#each axisLabels as label (label.x)}
				<text x={label.x} y={H - 2} font-size="9.5" fill="#646c5c" text-anchor="middle">
					{label.label}
				</text>
			{/each}
		</svg>
	</div>

	<div class="mt-2 flex items-center justify-between gap-3 text-[11px] text-dim">
		<span class="truncate">
			{#if selectedDay}{formatDayMonthShort(selectedDay.date)} · {formatBytes(selectedDay.bytes)}{/if}
		</span>
		<span class="shrink-0">{t('activity.maximum')} <strong class="font-medium text-fog">{formatBytes(max)}</strong></span>
	</div>
{/if}

<style>
	.chart-line {
		stroke-dasharray: 2600;
		stroke-dashoffset: 2600;
		animation: dash-in 1.2s var(--ease-ios) forwards;
	}

	.chart-area {
		opacity: 0;
		animation: fade-in 0.8s var(--ease-ios) 0.35s forwards;
	}

	@keyframes dash-in {
		to {
			stroke-dashoffset: 0;
		}
	}

	@keyframes fade-in {
		to {
			opacity: 1;
		}
	}
</style>
