<script lang="ts">
	import EyeBold from '@solar-icons/svelte/bold/eye';
	import AltArrowLeftBold from '@solar-icons/svelte/bold/alt-arrow-left';
	import { resolve } from '$app/paths';
	import { session } from '$lib/stores/session.svelte';
	import { formatDayMonth, formatNumber, expiryDisplay } from '$lib/utils/format';
	import { t } from '$lib/i18n';
	import type { SubscriptionBundle } from '$lib/types';

	let { bundle }: { bundle: SubscriptionBundle } = $props();
	let showBalance = $state(false);

	const hasSubscription = $derived(Boolean(bundle.expiresAt));
	const totalDays = $derived(
		hasSubscription
			? Math.max(
					0,
					Math.ceil((new Date(bundle.expiresAt).getTime() - Date.now()) / 86_400_000),
				)
			: 0,
	);
	const display = $derived(expiryDisplay(totalDays));
	const isExpired = $derived(totalDays === 0);
	const until = $derived(hasSubscription ? formatDayMonth(bundle.expiresAt) : '—');
	const durationLabel = $derived(display.word);
	const extraLabel = $derived(display.extraDays ? display.extra : null);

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
	const walletBalance = $derived(session.payload?.user.walletBalance ?? 0);
</script>

<div class="relative h-[172px] [perspective:1200px]">
	<div
		class="flip-card-inner relative h-full transition-transform duration-700 ease-in-out {showBalance
			? '[transform:rotateY(180deg)]'
			: ''}"
	>
		<div
			class="card-face card-face-front absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[26px] border p-5 {isExpired
				? 'border-white/10 bg-[#202322]'
				: 'card-lime border-transparent'}"
			aria-hidden={showBalance}
			inert={showBalance}
		>
			<!-- свечение карты обрезается по её скруглённым краям -->
			{#if !isExpired}
				<div
					class="pointer-events-none absolute inset-0 overflow-hidden rounded-[26px]"
					aria-hidden="true"
				>
					<div class="absolute -top-16 -right-10 size-44 rounded-full bg-white/30 blur-3xl"></div>
					<div class="absolute -bottom-24 right-2 size-40 rounded-full bg-white/20 blur-3xl"></div>
					<div class="absolute top-6 -left-8 size-32 rounded-full bg-white/25 blur-2xl"></div>
				</div>
			{/if}

			<!-- Временный зимний декор: снег на верхней кромке карты; летит вместе с переворотом -->
			<img
				src="/snow.svg"
				alt=""
				aria-hidden="true"
				draggable="false"
				class="pointer-events-none absolute inset-x-0 -top-[10px] z-10 w-full origin-right rotate-[0.35deg] select-none"
			/>

			<div class="relative flex h-full flex-col justify-between">
				<div class="flex items-start justify-between gap-3">
					<div>
						<div class="flex items-baseline gap-2">
							<span
								class="font-display text-[46px] leading-none font-bold tracking-tight text-white tabular-nums drop-shadow-[0_2px_8px_rgba(52,108,22,0.35)]"
							>
								{shownValue}
							</span>
							<span
								class="font-display text-[18px] font-semibold text-white/95 drop-shadow-[0_1px_4px_rgba(52,108,22,0.3)]"
							>
								{durationLabel}
							</span>
						</div>
						{#if extraLabel}
							<p class="mt-2 text-[12.5px] font-medium text-white/85">{extraLabel}</p>
						{/if}
					</div>
					<button
						type="button"
						class="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/25 text-white shadow-sm transition-colors hover:bg-white/35"
						aria-label={t('profile.showBalance')}
						onclick={() => (showBalance = true)}
					>
						<EyeBold class="size-[18px]" />
					</button>
				</div>

				<div class="flex items-end justify-between gap-3">
					{#if isExpired}
						<p class="text-[12px] font-medium text-white/60">Подписка закончилась</p>
						<a
							href={resolve('/tariffs')}
							class="shrink-0 rounded-xl bg-lime px-3.5 py-2 font-display text-[12px] font-bold text-night shadow-sm transition-colors hover:bg-lime/90"
						>
							Продлить
						</a>
					{:else}
						<div>
							<p class="text-[10.5px] font-semibold tracking-[0.14em] text-white/80 uppercase">
								{t('profile.activeUntil')}
							</p>
							<p class="mt-0.5 text-[15.5px] font-semibold text-white">{until}</p>
						</div>
						<span
							class="rounded-xl bg-white/30 px-3.5 py-2 font-display text-[12px] font-bold tracking-widest text-white shadow-sm"
						>
							{bundle.plan ?? t('profile.noConnection')}
						</span>
					{/if}
				</div>
			</div>
		</div>

		<div
			class="card-face card-face-back absolute inset-0 flex flex-col justify-between rounded-[26px] border border-lime/25 bg-[#182018] p-5"
			aria-hidden={!showBalance}
			inert={!showBalance}
		>
			<img
				src="/snow.svg"
				alt=""
				aria-hidden="true"
				draggable="false"
				class="pointer-events-none absolute inset-x-0 -top-[10px] z-10 w-full origin-left rotate-[0.35deg] select-none"
			/>
			<div class="flex items-start justify-between gap-3">
				<div>
					<p class="text-[10.5px] font-semibold tracking-[0.14em] text-lime/75 uppercase">
						{t('wallet.balanceShort')}
					</p>
					<p
						class="mt-2 font-display text-[36px] leading-none font-bold tracking-tight text-white tabular-nums"
					>
						{formatNumber(walletBalance)} ₽
					</p>
				</div>
				<button
					type="button"
					class="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-white/85"
					aria-label={t('profile.showSubscription')}
					onclick={() => (showBalance = false)}
				>
					<AltArrowLeftBold class="size-[18px]" />
				</button>
			</div>
			<div class="flex items-end justify-between gap-3">
				<p class="max-w-[185px] text-[11px] leading-relaxed text-white/55">
					{t('wallet.topupHint')}
				</p>
				<a
					href={resolve('/topup')}
					class="flex items-center gap-1 rounded-xl bg-lime px-3 py-2 text-[11px] font-bold text-night"
				>
					{t('wallet.topup')}
					<AltArrowLeftBold class="size-3 rotate-180" />
				</a>
			</div>
		</div>
	</div>
</div>

<style>
	.flip-card-inner {
		transform-style: preserve-3d;
		-webkit-transform-style: preserve-3d;
	}

	.card-face {
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
	}

	.card-face-front {
		transform: rotateY(0deg) translateZ(1px);
	}

	.card-face-back {
		transform: rotateY(180deg) translateZ(1px);
	}
</style>
