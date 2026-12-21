<script lang="ts">
	/**
	 * Пополнение кошелька.
	 *
	 * Деньги зачисляются колбэком Platega на сайте, поэтому после оплаты
	 * страница опрашивает статус заказа и обновляет сессию. Баланс можно
	 * потратить на подписку прямо в шторке покупки.
	 */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import AltArrowLeftBold from '@solar-icons/svelte/bold/alt-arrow-left';
	import AltArrowRightBold from '@solar-icons/svelte/bold/alt-arrow-right';
	import CheckCircleBold from '@solar-icons/svelte/bold/check-circle';
	import RefreshBold from '@solar-icons/svelte/bold/refresh';
	import Wallet2Bold from '@solar-icons/svelte/bold/wallet-2';
	import SubHeader from '$lib/components/SubHeader.svelte';
	import { showToast } from '$lib/stores/app.svelte';
	import {
		checkOrder,
		fetchPaymentProviders,
		refreshHistory,
		refreshSession,
		session,
		topupWallet,
		watchOrder,
		type PaymentProviderInfo,
	} from '$lib/stores/session.svelte';
	import { haptic, openExternal } from '$lib/telegram';
	import { t } from '$lib/i18n';
	import { formatNumber } from '$lib/utils/format';

	type Step = 1 | 2 | 3;

	interface PendingTopup {
		orderId: string;
		amount: number;
		paymentUrl: string;
		method: string;
		provider?: string;
		createdAt: number;
	}

	const PENDING_KEY = 'rava-topup-pending';
	const presets = [100, 300, 500, 1000, 2000, 5000];

	let step = $state<Step>(1);
	let amountText = $state('300');
	let method = $state<string>('card');
	let email = $state('');
	let paying = $state(false);
	let providers = $state<PaymentProviderInfo[]>([]);
	let providerId = $state('');

	const activeProviders = $derived(providers.filter((p) => p.enabled && p.methods.length > 0));
	const currentProvider = $derived(
		activeProviders.find((p) => p.id === providerId) ?? activeProviders[0] ?? null,
	);
	const availableMethods = $derived(currentProvider?.methods ?? []);

	const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
	const MAX_TOPUP = 10_000;
	let checking = $state(false);
	let paid = $state(false);
	let pending = $state<PendingTopup | null>(null);

	const amount = $derived(Math.min(MAX_TOPUP, Math.max(0, Math.round(Number(amountText) || 0))));
	const balance = $derived(session.payload?.user.walletBalance ?? 0);

	function updateAmount(event: Event): void {
		amountText = (event.currentTarget as HTMLInputElement).value.replace(/\D/g, '').slice(0, 5);
	}

	function normalizeAmount(): void {
		const parsed = Number(amountText);
		amountText = String(Math.min(MAX_TOPUP, Math.max(100, Number.isFinite(parsed) ? parsed : 300)));
	}

	function pickPreset(value: number): void {
		haptic('light');
		amountText = String(value);
	}

	function clearPending(): void {
		pending = null;
		try {
			window.sessionStorage.removeItem(PENDING_KEY);
		} catch {
			// ignore
		}
	}

	function onPaid(): void {
		paid = true;
		step = 3;
		clearPending();
		void refreshHistory();
	}

	async function loadProviders(): Promise<void> {
		const list = await fetchPaymentProviders();
		providers = list;
		const active = list.filter((p) => p.enabled && p.methods.length > 0);
		if (!active.length) return;
		if (!active.some((p) => p.id === providerId)) providerId = active[0].id;
		const current = active.find((p) => p.id === providerId) ?? active[0];
		if (!current.methods.includes(method)) method = current.methods[0] ?? 'sbp';
	}

	function pickProvider(id: string): void {
		haptic('light');
		providerId = id;
		const provider = activeProviders.find((p) => p.id === id);
		if (provider && !provider.methods.includes(method)) {
			method = provider.methods[0] ?? 'sbp';
		}
	}

	onMount(() => {
		void loadProviders();
		try {
			const raw = window.sessionStorage.getItem(PENDING_KEY);
			if (!raw) return;
			const saved = JSON.parse(raw) as PendingTopup;
			if (!saved?.orderId || Date.now() - saved.createdAt > 30 * 60_000) {
				window.sessionStorage.removeItem(PENDING_KEY);
				return;
			}
			pending = saved;
			step = 3;
			watchOrder(saved.orderId, 600_000, 'topup', onPaid);
		} catch (error) {
			console.warn('[topup] не удалось восстановить платёж:', error);
		}
	});

	async function createTopup(): Promise<void> {
		if (paying) return;
		normalizeAmount();
		if (amount < 100) {
			showToast(t('topup.amountRange'), 'info');
			return;
		}

		const cleanEmail = email.trim();
		if (!EMAIL_RE.test(cleanEmail)) {
			haptic('error');
			showToast(t('topup.emailInvalid'), 'info');
			return;
		}

		const provider = currentProvider;
		if (!provider) {
			haptic('error');
			showToast(t('purchase.error'), 'info');
			return;
		}

		paying = true;
		try {
			const chosenMethod = provider.methods.includes(method)
				? method
				: (provider.methods[0] ?? 'sbp');
			const result = await topupWallet(amount, chosenMethod, cleanEmail, provider.id);
			const saved: PendingTopup = {
				orderId: result.orderId,
				amount: result.amount,
				paymentUrl: result.paymentUrl,
				method: chosenMethod,
				provider: provider.title,
				createdAt: Date.now(),
			};
			pending = saved;
			try {
				window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(saved));
			} catch {
				// ignore
			}
			haptic('success');
			step = 3;
			watchOrder(result.orderId, 600_000, 'topup', onPaid);
			openExternal(result.paymentUrl);
		} catch (error) {
			haptic('error');
			showToast(error instanceof Error ? error.message : t('purchase.error'), 'info');
		} finally {
			paying = false;
		}
	}

	async function checkNow(): Promise<void> {
		if (!pending || checking) return;
		checking = true;
		try {
			const status = await checkOrder(pending.orderId);
			if (status === 'paid') {
				haptic('success');
				await refreshSession();
				onPaid();
				showToast(t('wallet.topupPaid'), 'check');
				return;
			}
			if (status === 'failed') {
				haptic('error');
				showToast('Платёж не прошёл', 'info');
				clearPending();
				step = 1;
				return;
			}
			showToast(t('wallet.pendingTitle'), 'info');
		} finally {
			checking = false;
		}
	}

	function startNew(): void {
		haptic('light');
		clearPending();
		paid = false;
		step = 1;
		amountText = '300';
		const current = currentProvider;
		method = current?.methods[0] ?? 'card';
	}
</script>

<svelte:head>
	<title>{t('brand.name')} — {t('topup.title')}</title>
</svelte:head>

<SubHeader title={t('topup.title')} subtitle={t('wallet.topupHint')} />

<!-- текущий баланс -->
<section class="mt-5 flex items-center gap-3 rounded-[22px] border border-lime/20 bg-lime/[0.06] p-4">
	<span class="flex size-10 items-center justify-center rounded-2xl bg-lime/10 text-lime">
		<Wallet2Bold class="size-[20px]" />
	</span>
	<div>
		<p class="text-[11px] text-dim">{t('wallet.balance')}</p>
		<p class="mt-0.5 font-display text-[24px] font-bold text-white">
			{formatNumber(balance)} ₽
		</p>
	</div>
</section>

<div class="mt-6 flex items-center justify-center gap-2" aria-label={t('topup.stepOf', { step })}>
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
	<section class="mt-10 text-center" aria-labelledby="topup-amount-title">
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
		<div class="grid grid-cols-3 gap-2.5">
			{#each presets as preset (preset)}
				<button
					type="button"
					class="tap rounded-2xl border py-3 text-[14px] font-bold transition-colors {amount ===
					preset
						? 'border-lime/60 bg-lime/10 text-lime'
						: 'border-white/[0.08] bg-white/[0.03] text-fog'}"
					onclick={() => pickPreset(preset)}
				>
					{formatNumber(preset)} ₽
				</button>
			{/each}
		</div>
	</section>

	<button
		type="button"
		class="accent-btn tap mt-8 w-full rounded-full py-4 text-[15px] font-bold"
		onclick={() => {
			normalizeAmount();
			haptic('light');
			step = 2;
		}}
	>
		{t('topup.continue')}
	</button>
{:else if step === 2}
	<section class="mt-7">
		<div class="flex items-center justify-between rounded-[20px] border border-line bg-panel px-4 py-3.5">
			<span class="text-[12px] text-dim">{t('topup.toPay')}</span>
			<span class="font-display text-[20px] font-bold text-lime">{formatNumber(amount)} ₽</span>
		</div>

		<label class="mt-6 block text-[13px] font-medium text-dim" for="topup-email">
			{t('topup.email')}
		</label>
		<input
			id="topup-email"
			bind:value={email}
			type="email"
			inputmode="email"
			autocomplete="email"
			class="mt-2 h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-[14px] text-white outline-none placeholder:text-white/25 focus:border-lime/50"
			placeholder={t('topup.enterEmail')}
		/>
		<p class="mt-1.5 text-[10px] text-faint">{t('topup.emailHint')}</p>

		{#if activeProviders.length === 0}
			<p class="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3 text-[12px] text-dim">
				{t('topup.gatewayPending')}
			</p>
		{:else}
			{#if activeProviders.length > 1}
				<p class="mt-6 mb-3 text-[13px] font-medium text-dim">{t('topup.provider')}</p>
				<div class="grid grid-cols-2 gap-2.5">
					{#each activeProviders as provider (provider.id)}
						<button
							type="button"
							class="tap flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors {providerId ===
							provider.id
								? 'border-lime/60 bg-lime/10'
								: 'border-white/[0.08] bg-white/[0.03]'}"
							aria-pressed={providerId === provider.id}
							onclick={() => pickProvider(provider.id)}
						>
							<span class="text-[13px] font-bold text-white">{provider.title}</span>
							<span
								class="flex size-5 items-center justify-center rounded-full border {providerId ===
								provider.id
									? 'border-lime bg-lime text-night'
									: 'border-white/20'}"
							>
								{#if providerId === provider.id}
									<CheckCircleBold class="size-3.5" />
								{/if}
							</span>
						</button>
					{/each}
				</div>
			{/if}

			<p class="mt-6 mb-3 text-[13px] font-medium text-dim">{t('topup.paymentMethod')}</p>
			<div class="space-y-2.5">
				{#each availableMethods as item (item)}
					<button
						type="button"
						class="tap flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-colors {method ===
						item
							? 'border-lime/60 bg-lime/10'
							: 'border-white/[0.08] bg-white/[0.03]'}"
						aria-pressed={method === item}
						onclick={() => {
							haptic('light');
							method = item;
						}}
					>
						<span>
							<span class="block text-[13px] font-bold text-white">
								{currentProvider?.title ?? ''}
							</span>
							<span class="mt-0.5 block text-[11px] text-dim">{t('topup.' + item)}</span>
						</span>
						<span
							class="flex size-5 items-center justify-center rounded-full border {method === item
								? 'border-lime bg-lime text-night'
								: 'border-white/20'}"
						>
							{#if method === item}
								<CheckCircleBold class="size-3.5" />
							{/if}
						</span>
					</button>
				{/each}
			</div>
		{/if}

		<div class="mt-7 flex gap-3">
			<button
				type="button"
				class="tap flex-1 rounded-full bg-white/5 py-4 text-[14px] font-bold text-white/70"
				onclick={() => {
					haptic('light');
					step = 1;
				}}
			>
				{t('topup.backAmount')}
			</button>
			<button
				type="button"
				class="accent-btn tap flex-[1.5] rounded-full py-4 text-[14px] font-bold disabled:opacity-60"
				disabled={paying || !currentProvider}
				onclick={createTopup}
			>
				{paying ? t('purchase.creating') : t('topup.pay')}
			</button>
		</div>
		<p class="mt-3 text-center text-[10px] text-faint">{t('purchase.secure')}</p>
	</section>
{:else if paid}
	<section class="mt-12 text-center">
		<span class="mx-auto flex size-16 items-center justify-center rounded-full bg-lime/15 text-lime">
			<CheckCircleBold class="size-8" />
		</span>
		<h2 class="mt-5 font-display text-[22px] font-bold text-white">
			{t('wallet.topupSuccessTitle')}
		</h2>
		<p class="mt-2 text-[12px] leading-relaxed text-dim">{t('wallet.topupSuccessText')}</p>
		<p class="mt-4 font-display text-[28px] font-bold text-lime">{formatNumber(balance)} ₽</p>

		<a
			href={resolve('/tariffs')}
			class="accent-btn tap mt-8 flex w-full items-center justify-center rounded-full py-4 text-[15px] font-bold"
		>
			{t('nav.tariffs')}
		</a>
		<button
			type="button"
			class="tap mt-3 w-full rounded-full bg-white/5 py-3.5 text-[13px] font-semibold text-white/70"
			onclick={startNew}
		>
			{t('topup.new')}
		</button>
	</section>
{:else}
	<section class="mt-10 text-center">
		<span class="mx-auto flex size-16 items-center justify-center rounded-full bg-amber-400/15 text-amber-300">
			<RefreshBold class="size-7" />
		</span>
		<h2 class="mt-5 font-display text-[21px] font-bold text-white">
			{t('wallet.pendingTitle')}
		</h2>
		<p class="mt-2 text-[12px] leading-relaxed text-dim">{t('wallet.pendingText')}</p>
		{#if pending}
			<p class="mt-4 text-[12px] text-dim">
									{t('topup.amountResult', {
						amount: formatNumber(pending.amount),
						method: pending.provider
							? `${pending.provider} · ${t('topup.' + pending.method)}`
							: t('topup.' + pending.method),
					})}
			</p>
		{/if}

		{#if pending}
			<button
				type="button"
				class="accent-btn tap mt-7 flex w-full items-center justify-center gap-2 rounded-full py-4 text-[14px] font-bold"
				onclick={() => openExternal(pending!.paymentUrl)}
			>
				{t('wallet.openPayment')}
				<AltArrowRightBold class="size-4" />
			</button>
		{/if}

		<button
			type="button"
			class="tap mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-white/5 py-3.5 text-[13px] font-semibold text-white/70 disabled:opacity-60"
			disabled={checking}
			onclick={checkNow}
		>
			<RefreshBold class="size-4 {checking ? 'animate-spin' : ''}" />
			{t('wallet.checkPayment')}
		</button>

		<button
			type="button"
			class="tap mt-5 inline-flex items-center gap-1 text-[12px] font-medium text-dim"
			onclick={startNew}
		>
			<AltArrowLeftBold class="size-4" />
			{t('wallet.backToTopup')}
		</button>
	</section>
{/if}
