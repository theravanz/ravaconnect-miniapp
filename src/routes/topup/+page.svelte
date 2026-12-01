<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import AltArrowLeftBold from '@solar-icons/svelte/bold/alt-arrow-left';
	import AltArrowRightBold from '@solar-icons/svelte/bold/alt-arrow-right';
	import CheckCircleBold from '@solar-icons/svelte/bold/check-circle';
	import {
		addWalletTransaction,
		restorePendingPayment,
		savePendingPayment,
		showToast,
		ui,
		type PaymentMethod,
	} from '$lib/stores/app.svelte';
	import { haptic } from '$lib/telegram';
	import { t } from '$lib/i18n';
	import { formatNumber } from '$lib/utils/format';

	type Step = 1 | 2 | 3;

	const presets = [100, 200, 300, 500, 700, 1000];
	const paymentMethods: {
		id: PaymentMethod;
		title?: string;
		titleKey?: string;
		subtitle?: string;
		subtitleKey?: string;
	}[] = [
		{ id: 'card', title: 'PLATEGA', subtitleKey: 'topup.card' },
		{ id: 'sbp', title: 'PLATEGA', subtitleKey: 'topup.sbp' },
		{ id: 'stars', title: 'TELEGRAM', subtitleKey: 'topup.stars' },
		{ id: 'crypto', titleKey: 'topup.crypto', subtitle: '2328' },
	];

	let step = $state<Step>(1);
	let amountText = $state('300');
	let promoCode = $state('');
	let paymentMethod = $state<PaymentMethod>('card');

	const amount = $derived(Math.min(99_999, Number(amountText) || 0));
	const currentPayment = $derived(ui.pendingPayment);

	onMount(() => {
		restorePendingPayment();
		if (ui.pendingPayment) step = 3;
	});

	function updateAmount(event: Event): void {
		amountText = (event.currentTarget as HTMLInputElement).value.replace(/\D/g, '').slice(0, 5);
	}

	function normalizeAmount(): void {
		const parsed = Number(amountText);
		amountText = String(Math.min(99_999, Math.max(100, Number.isFinite(parsed) ? parsed : 300)));
	}

	function createPayment(): void {
		normalizeAmount();
		if (amount < 100) return;

		const id = `payment-${Date.now()}`;
		savePendingPayment({
			id,
			amount,
			title: t('history.topup'),
			method: paymentMethod,
			status: 'pending',
		});
		addWalletTransaction({
			title: `${t('history.topup')} · ${paymentMethodLabel(paymentMethod)}`,
			amount,
			kind: 'topup',
			status: 'pending',
		});
		haptic('medium');
		step = 3;
	}

	function startNewTopup(): void {
		savePendingPayment(null);
		amountText = '300';
		promoCode = '';
		paymentMethod = 'card';
		step = 1;
		haptic('light');
	}

	function paymentMethodLabel(method: PaymentMethod): string {
		return {
			card: `PLATEGA · ${t('topup.card')}`,
			sbp: `PLATEGA · ${t('topup.sbp')}`,
			stars: `TELEGRAM ${t('topup.stars')}`,
			crypto: `${t('topup.crypto')} 2328`,
		}[method];
	}

	function applyPromo(): void {
		if (promoCode.trim()) showToast(t('topup.promoSaved'), 'info');
	}
</script>

<svelte:head>
	<title>{t('brand.name')} — {t('topup.title')}</title>
</svelte:head>

<div class="relative flex h-11 items-center justify-center">
	<a
		href={resolve('/')}
		class="tap glass absolute left-0 flex size-10 items-center justify-center rounded-full text-fog"
		aria-label={t('topup.backHome')}
	>
		<AltArrowLeftBold class="size-[19px]" />
	</a>
	<h1 class="font-display text-[20px] font-bold tracking-tight">{t('topup.title')}</h1>
</div>

<div class="mt-7 flex items-center justify-center gap-2" aria-label={t('topup.stepOf', { step })}>
	{#each ['topup.step.amount', 'topup.step.payment', 'topup.step.done'] as key, i (key)}
		<div class="flex items-center gap-2">
			<span
				class="flex size-7 items-center justify-center rounded-full text-[11px] font-bold {step >= i + 1
					? 'bg-lime text-night'
					: 'bg-white/[0.07] text-faint'}"
			>
				{i + 1}
			</span>
			<span class="text-[11px] {step >= i + 1 ? 'text-fog' : 'text-faint'}">{t(key)}</span>
		</div>
		{#if i < 2}
			<div class="h-px w-5 bg-white/10"></div>
		{/if}
	{/each}
</div>

{#if step === 1}
	<section class="mt-12 text-center" aria-labelledby="topup-amount-title">
		<p id="topup-amount-title" class="text-[13px] font-medium text-dim">{t('topup.amount')}</p>
		<div class="mx-auto mt-3 flex max-w-[290px] items-baseline justify-center gap-2">
			<input
				bind:value={amountText}
				oninput={updateAmount}
				onblur={normalizeAmount}
				type="text"
				inputmode="numeric"
				pattern="[0-9]*"
				maxlength="5"
				aria-label={t('topup.amountRub')}
				class="w-full border-0 border-b-2 border-lime/45 bg-transparent p-0 pb-2 text-center font-display text-[54px] leading-none font-bold tracking-tight text-lime outline-none focus:border-lime"
			/>
			<span class="font-display text-[27px] font-bold text-lime">₽</span>
		</div>
		<p class="mt-3 text-[12px] text-dim">{t('topup.enterAmount')}</p>
		<p class="mt-1 text-[10px] text-faint">{t('topup.amountRange')}</p>
	</section>

	<section class="mt-10" aria-label={t('topup.popularAmounts')}>
		<p class="mb-3 text-center text-[12px] text-dim">{t('topup.popular')}</p>
		<div class="-mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
			{#each presets as preset (preset)}
				<button
					type="button"
					class="tap-sm shrink-0 snap-start rounded-full border px-5 py-3 text-[13px] font-semibold transition-colors {amount === preset
						? 'border-lime/50 bg-lime/12 text-lime'
						: 'border-white/[0.08] bg-white/[0.04] text-fog'}"
					aria-pressed={amount === preset}
					onclick={() => (amountText = String(preset))}
				>
					{formatNumber(preset)} ₽
				</button>
			{/each}
		</div>
	</section>

	<div class="mt-10 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-4">
		<p class="text-[12px] text-dim">{t('topup.currentBalance')}</p>
		<p class="mt-1 font-display text-[20px] font-bold text-white">
			{formatNumber(ui.balance)} ₽
		</p>
	</div>

	<button
		type="button"
		class="accent-btn tap mt-5 flex w-full items-center justify-center gap-2 rounded-[20px] py-4 text-[15px] font-bold disabled:cursor-not-allowed disabled:opacity-40"
		disabled={amount < 100}
		onclick={() => {
			normalizeAmount();
			step = 2;
			haptic('light');
		}}
	>
		{t('topup.continue')} <AltArrowRightBold class="size-5" />
	</button>
{:else if step === 2}
	<section class="mt-8 rounded-[24px] border border-white/[0.07] bg-white/[0.035] p-5">
		<p class="text-[12px] text-dim">{t('topup.toPay')}</p>
		<p class="mt-1 font-display text-[28px] font-bold text-lime">{formatNumber(amount)} ₽</p>

		<label for="topup-promo" class="mt-5 block text-[12px] text-dim">{t('topup.promo')}</label>
		<div class="mt-2 flex gap-2">
			<input
				id="topup-promo"
				bind:value={promoCode}
				class="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-3 text-[13px] text-white outline-none placeholder:text-white/25 focus:border-lime/50"
				placeholder={t('topup.enterPromo')}
				autocomplete="off"
			/>
			<button
				type="button"
				class="rounded-xl bg-white/[0.07] px-3 text-[12px] font-semibold text-fog disabled:opacity-40"
				disabled={!promoCode.trim()}
				onclick={applyPromo}
			>
				{t('common.apply')}
			</button>
		</div>

		<p class="mt-5 text-[12px] font-medium text-dim">{t('topup.paymentMethod')}</p>
		<div class="mt-2.5 grid grid-cols-2 gap-2">
			{#each paymentMethods as method (method.id)}
				<button
					type="button"
					class="rounded-2xl border p-3 text-left transition-colors {paymentMethod === method.id
						? 'border-lime/50 bg-lime/10'
						: 'border-white/[0.08] bg-white/[0.03]'}"
					aria-pressed={paymentMethod === method.id}
					onclick={() => (paymentMethod = method.id)}
				>
					<span class="block text-[12px] font-bold text-white">{method.titleKey ? t(method.titleKey) : method.title}</span>
					<span class="mt-1 block text-[11px] text-white/45">{method.subtitleKey ? t(method.subtitleKey) : method.subtitle}</span>
				</button>
			{/each}
		</div>
	</section>

	<button
		type="button"
		class="accent-btn tap mt-5 w-full rounded-[20px] py-4 text-[15px] font-bold"
		onclick={createPayment}
	>
		{t('topup.pay')} · {formatNumber(amount)} ₽
	</button>
	<p class="mt-2 text-center text-[10px] text-faint">
		{t('topup.demo')}
	</p>
	<button
		type="button"
		class="tap mt-3 w-full rounded-xl py-3 text-[13px] font-medium text-dim"
		onclick={() => (step = 1)}
	>
		{t('topup.backAmount')}
	</button>
{:else}
	<section class="mt-10 rounded-[26px] border border-lime/20 bg-lime/[0.06] p-6 text-center">
		<span class="mx-auto flex size-14 items-center justify-center rounded-full bg-lime/15 text-lime">
			<CheckCircleBold class="size-7" />
		</span>
		<h2 class="mt-4 font-display text-[19px] font-bold text-white">{t('topup.created')}</h2>
		<p class="mt-2 text-[13px] leading-relaxed text-dim">
			{t('topup.amountResult', {
				amount: currentPayment ? formatNumber(currentPayment.amount) : '',
				method: currentPayment ? paymentMethodLabel(currentPayment.method) : '',
			})}
		</p>
		{#if currentPayment}
			<p class="mt-1 text-[11px] text-dim">{currentPayment.title}</p>
		{/if}
		<span class="mt-4 inline-flex rounded-full bg-white/[0.07] px-3 py-1.5 text-[11px] font-semibold text-lime">
			{t('topup.status')}
		</span>
		<p class="mt-4 text-[11px] leading-relaxed text-faint">
			{t('topup.gatewayPending')}
		</p>
	</section>

	<a
		href={resolve('/history')}
		class="tap glass mt-4 flex w-full items-center justify-center rounded-[20px] py-4 text-[14px] font-semibold text-fog"
	>
		{t('topup.viewHistory')}
	</a>
	<button
		type="button"
		class="tap mt-2 w-full rounded-xl py-3 text-[13px] font-medium text-dim"
		onclick={startNewTopup}
	>
		{t('topup.new')}
	</button>
{/if}
