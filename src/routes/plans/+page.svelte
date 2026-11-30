<script lang="ts">
	import Header from '$lib/components/Header.svelte';
	import Placeholder from '$lib/components/Placeholder.svelte';
	import LockSimple from '~icons/ph/lock-simple';
	import CheckCircleFill from '~icons/ph/check-circle-fill';
	import Crown from '~icons/ph/crown';

	let { data } = $props();

	const plans = [
		{ name: 'LITE', note: 'Базовые локации для повседневных задач' },
		{ name: 'PRO', note: 'Оптимальный баланс скорости и регионов' },
		{ name: 'ULTRA', note: 'Максимум скорости, все локации, без лимитов' },
	];
</script>

<svelte:head>
	<title>LIME VPN — Тарифы</title>
</svelte:head>

<Header />

<section
	class="animate-rise mt-6 rounded-[28px] border border-line bg-panel p-4"
	aria-label="Тарифные планы"
>
	<h2 class="text-[16px] font-semibold tracking-tight">Тарифные планы</h2>
	<p class="mt-1 text-[12.5px] text-dim">Продажа подписок откроется в ближайшем обновлении</p>

	<div class="mt-4 space-y-2.5">
		{#each plans as plan (plan.name)}
			{@const isCurrent = plan.name === data.currentPlan}
			<div
				class="flex items-center gap-3.5 rounded-[20px] px-4 py-3.5 {isCurrent
					? 'bg-lime/10 ring-1 ring-lime/35'
					: 'bg-raised ring-1 ring-white/[0.05] ring-inset'}"
			>
				<span
					class="flex size-9 shrink-0 items-center justify-center rounded-2xl {isCurrent
						? 'bg-lime/15 text-lime'
						: 'bg-white/[0.05] text-faint'}"
				>
					{#if isCurrent}
						<CheckCircleFill class="size-[19px]" />
					{:else}
						<LockSimple class="size-[19px]" />
					{/if}
				</span>
				<div class="min-w-0 flex-1">
					<p
						class="font-display text-[13px] font-semibold tracking-wide {isCurrent
							? 'text-lime'
							: 'text-fog'}"
					>
						{plan.name}
					</p>
					<p class="mt-0.5 text-[12px] leading-snug text-dim">{plan.note}</p>
				</div>
				{#if isCurrent}
					<span
						class="shrink-0 rounded-full bg-lime/15 px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-lime uppercase"
					>
						ваш план
					</span>
				{:else}
					<span class="shrink-0 text-[11px] font-medium text-faint">скоро</span>
				{/if}
			</div>
		{/each}
	</div>
</section>

<Placeholder
	badge={null}
	title="Оплата уже в пути"
	text="Мы готовим платёжный шлюз: карта, СБП и Telegram Stars. Останется выбрать тариф — остальное сделаем за вас."
>
	{#snippet icon()}
		<Crown class="size-7" />
	{/snippet}
</Placeholder>
