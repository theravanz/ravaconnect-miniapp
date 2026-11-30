<script lang="ts">
	import Bolt from '~icons/ph/lightning-fill';
	import { expiryDisplay, formatDayMonth } from '$lib/utils/format';
	import type { SubscriptionBundle } from '$lib/types';

	let { bundle }: { bundle: SubscriptionBundle } = $props();

	const totalDays = $derived(
		Math.max(0, Math.ceil((new Date(bundle.expiresAt).getTime() - Date.now()) / 86_400_000)),
	);
	const display = $derived(expiryDisplay(totalDays));
	const until = $derived(formatDayMonth(bundle.expiresAt));

	/* счётчик «прокручивается» от нуля при появлении карточки */
	let shown = $state(-1);

	$effect(() => {
		const target = display.value;
		const start = performance.now();
		const duration = 650;
		let raf = 0;
		const tick = (t: number) => {
			const p = Math.min(1, (t - start) / duration);
			shown = Math.round(target * (1 - Math.pow(1 - p, 3)));
			if (p < 1) raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});

	const shownValue = $derived(shown < 0 ? display.value : shown);
</script>

<div class="card-lime relative h-[172px] overflow-hidden rounded-[26px] p-5">
	<!-- мягкие блики поверх градиента -->
	<div
		class="pointer-events-none absolute -top-16 -right-10 size-44 rounded-full bg-white/25 blur-3xl"
	></div>
	<div
		class="pointer-events-none absolute -bottom-20 right-4 size-44 rounded-full bg-black/45 blur-3xl"
	></div>

	<div class="relative flex h-full flex-col justify-between">
		<div class="flex items-start justify-between gap-3">
			<div>
				<div class="flex items-baseline gap-2">
					<span
						class="font-display text-[46px] leading-none font-bold tracking-tight text-ink tabular-nums"
					>
						{shownValue}
					</span>
					<span class="font-display text-[18px] font-semibold text-ink/90">{display.word}</span>
				</div>
				{#if display.extra}
					<p class="mt-2 text-[12.5px] font-medium text-ink/65">{display.extra}</p>
				{/if}
			</div>
			<span
				class="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink/10 text-ink/75"
			>
				<Bolt class="size-[18px]" />
			</span>
		</div>

		<div class="flex items-end justify-between gap-3">
			<div>
				<p class="text-[10.5px] font-semibold tracking-[0.14em] text-ink/60 uppercase">
					Активно до
				</p>
				<p class="mt-0.5 text-[15.5px] font-semibold text-ink">{until}</p>
			</div>
			<span
				class="rounded-xl bg-ink px-3.5 py-2 font-display text-[12px] font-bold tracking-widest text-lime shadow-lg"
			>
				{bundle.plan}
			</span>
		</div>
	</div>
</div>
