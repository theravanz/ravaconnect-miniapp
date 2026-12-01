<script lang="ts">
	import { formatBytes, formatDayMonth, monthShortOf } from '$lib/utils/format';
	import { t } from '$lib/i18n';
	import type { TrafficPoint } from '$lib/types';

	let { history }: { history: TrafficPoint[] } = $props();

	interface Cell {
		date: string;
		bytes: number;
	}

	type Slot = Cell | null;

	const LEVEL_CLASSES = ['', 'bg-lime/25', 'bg-lime/45', 'bg-lime/70', 'bg-lime'] as const;

	const max = $derived(Math.max(1, ...history.map((p) => p.bytes)));

	/* колонки-недели, выровненные по понедельникам; null — будущие дни */
	const weeks = $derived.by(() => {
		const columns: Slot[][] = [];
		if (!history.length) return columns;

		const first = new Date(`${history[0].date}T00:00:00`);
		let current: Slot[] = Array.from({ length: (first.getDay() + 6) % 7 }, () => null);

		for (const point of history) {
			const day = new Date(`${point.date}T00:00:00`);
			if ((day.getDay() + 6) % 7 === 0 && current.some(Boolean)) {
				columns.push(current);
				current = [];
			}
			current.push({ date: point.date, bytes: point.bytes });
		}
		if (current.some(Boolean)) columns.push(current);
		const last = columns.at(-1);
		if (last) while (last.length < 7) last.push(null);
		return columns;
	});

	const monthLabels = $derived.by(() => {
		const labels: { week: number; label: string }[] = [];
		let prev = -1;
		weeks.forEach((_column, week) => {
			const mid = weeks[week][Math.min(3, weeks[week].length - 1)];
			if (!mid) return;
			const month = new Date(`${mid.date}T00:00:00`).getMonth();
			if (month !== prev) {
				labels.push({ week, label: monthShortOf(mid.date) });
				prev = month;
			}
		});
		return labels;
	});

	let selected = $state<Cell | null>(null);
	const active = $derived(
		selected ?? [...history].reverse().find((p) => p.bytes > 0) ?? history.at(-1) ?? null,
	);

	function levelOf(bytes: number): number {
		if (bytes <= 0) return 0;
		const ratio = bytes / max;
		if (ratio <= 0.25) return 1;
		if (ratio <= 0.5) return 2;
		if (ratio <= 0.75) return 3;
		return 4;
	}
</script>

<div>
	<div class="overflow-x-auto">
		<div class="min-w-max px-0.5 pb-1">
			<!-- подписи месяцев -->
			<div class="mb-1.5 flex gap-[3px]">
				{#each weeks as _column, week (week)}
					{@const label = monthLabels.find((m) => m.week === week)}
					<div class="flex w-[13px] justify-center">
						{#if label}<span class="text-[10px] font-medium text-faint">{label.label}</span>{/if}
					</div>
				{/each}
			</div>

			<!-- сетка: колонки = недели, строки = дни -->
			<div class="flex gap-[3px]">
				{#each weeks as column, week (week)}
					<div class="flex flex-col gap-[3px]">
						{#each column as cell, row (cell ? cell.date : `${week}-${row}`)}
							{#if cell}
								{@const level = levelOf(cell.bytes)}
								{@const flat = level === 0}
								<button
									type="button"
									tabindex="-1"
									aria-label="{cell.date}: {cell.bytes > 0
										? formatBytes(cell.bytes)
										: t('traffic.noTraffic')}"
									class="animate-cell-in flex size-[13px] items-center justify-center rounded-[4px] transition-transform duration-200 {flat
										? 'bg-white/[0.05]'
										: LEVEL_CLASSES[level]} {selected?.date === cell.date
										? 'ring-1 ring-lime-bright'
										: ''}"
									style:animation-delay={`${Math.min(520, (week * 7 + row) * 4)}ms`}
									onclick={() => (selected = cell)}
								>
									{#if flat}
										<!-- крестик: день без трафика -->
										<svg viewBox="0 0 10 10" class="size-[7px] text-faint" aria-hidden="true">
											<path
												d="M2 2l6 6M8 2l-6 6"
												stroke="currentColor"
												stroke-width="1.5"
												stroke-linecap="round"
											/>
										</svg>
									{/if}
								</button>
							{:else}
								<span class="size-[13px]"></span>
							{/if}
						{/each}
					</div>
				{/each}
			</div>
		</div>
	</div>

	<!-- выбранный день + легенда -->
	<div class="mt-3 flex items-center justify-between gap-3">
		<p class="min-w-0 truncate text-[11.5px] text-dim">
			{#if active}
				<span class="font-medium text-fog">{formatDayMonth(active.date)}</span>
				· {active.bytes > 0
					? `${formatBytes(active.bytes)} ${t('traffic.trafficSuffix')}`
					: t('traffic.noTraffic')}
			{/if}
		</p>
		<div class="flex shrink-0 items-center gap-1.5">
			<svg viewBox="0 0 10 10" class="size-[9px] text-faint" aria-hidden="true">
				<path
					d="M2 2l6 6M8 2l-6 6"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linecap="round"
				/>
			</svg>
			{#each ['bg-lime/25', 'bg-lime/45', 'bg-lime/70', 'bg-lime'] as cls (cls)}
				<span class="size-[9px] rounded-[3px] {cls}"></span>
			{/each}
		</div>
	</div>
</div>
