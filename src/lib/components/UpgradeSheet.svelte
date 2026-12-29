<script lang="ts">
	/**
	 * Модальное окно покупки / апгрейда / продления тарифа.
	 */
	import { fade, fly } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import { resolve } from '$app/paths';
	import CloseBold from '@solar-icons/svelte/bold/close';
	import ArrowRightBold from '@solar-icons/svelte/bold/arrow-right';
	import AltArrowLeftBold from '@solar-icons/svelte/bold/alt-arrow-left';
	import Wallet2Bold from '@solar-icons/svelte/bold/wallet-2';
	import { showToast, ui } from '$lib/stores/app.svelte';
	import {
		fetchPaymentProviders,
		payFromWallet,
		purchase,
		refreshHistory,
		refreshSession,
		session,
		watchOrder,
		type PaymentProviderInfo,
	} from '$lib/stores/session.svelte';
	import { haptic, openExternal } from '$lib/telegram';
	import { t } from '$lib/i18n';
	import { formatNumber } from '$lib/utils/format';
	import { type PlanId, type DurationMonths, planPricing, customRange } from '$lib/tariffs';
	import { catalog } from '$lib/stores/catalog.svelte';

	type PayMethod = string;

	interface Props {
		open: boolean;
		onclose: () => void;
		mode: 'buy' | 'upgrade' | 'renew' | 'gift';
		planId: PlanId | null;
		months: DurationMonths;
		currentPlanId?: PlanId | null;
		monthly?: number;
		devices?: number;
		trafficIdx?: number;
		lteIdx?: number;
	}

	let {
		open,
		onclose,
		mode,
		planId,
		months,
		currentPlanId,
		monthly,
		devices,
		trafficIdx,
		lteIdx,
	}: Props = $props();

	let step = $state<1 | 2>(1);
	let promoCode = $state('');
	let email = $state('');
	let payMethod = $state<PayMethod>('card');
	let paying = $state(false);
	let providers = $state<PaymentProviderInfo[]>([]);
	let providerId = $state('');

	const activeProviders = $derived(providers.filter((p) => p.enabled && p.methods.length > 0));
	const currentProvider = $derived(
		activeProviders.find((p) => p.id === providerId) ?? activeProviders[0] ?? null,
	);
	const availableMethods = $derived(currentProvider?.methods ?? []);

	const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

	// Безопасное получение данных плана из актуального каталога бота
	const plan = $derived.by(() => {
		if (!planId) return null;
		if (planId === 'CUSTOM')
			return { id: 'CUSTOM' as const, monthly: monthly ?? catalog.data.custom.base };
		return catalog.data.plans[planId] || null;
	});

	// Вычисляем цену только если план определен
	const pricing = $derived.by(() => {
		if (!plan || !planId) return { total: 0, benefit: 0, rate: 0 };
		return planPricing(plan.monthly, planId, months, customRange(catalog.data.custom));
	});

	function close(): void {
		haptic('light');
		onclose();
	}

	/* При открытии шторки сообщаем глобальному стору, чтобы фон ушел вглубь */
	$effect(() => {
		if (!open) return;
		ui.sheetOpen = true;
		return () => {
			ui.sheetOpen = false;
		};
	});

	const total = $derived(pricing.total);
	const walletBalance = $derived(session.payload?.user.walletBalance ?? 0);
	const canPayFromWallet = $derived(walletBalance + 0.001 >= total);

	async function loadProviders(): Promise<void> {
		const list = await fetchPaymentProviders();
		providers = list;
		const active = list.filter((p) => p.enabled && p.methods.length > 0);
		if (!active.length) return;
		if (!active.some((p) => p.id === providerId)) providerId = active[0].id;
		const current = active.find((p) => p.id === providerId) ?? active[0];
		if (payMethod !== 'wallet' && !current.methods.includes(payMethod)) {
			payMethod = current.methods[0] ?? 'sbp';
		}
	}

	function pickProvider(id: string): void {
		haptic('light');
		providerId = id;
		const provider = activeProviders.find((p) => p.id === id);
		if (provider && !provider.methods.includes(payMethod)) {
			payMethod = provider.methods[0] ?? 'sbp';
		}
	}

	$effect(() => {
		if (open) {
			step = 1;
			promoCode = '';
			providers = [];
			providerId = '';
			payMethod = mode !== 'gift' && walletBalance + 0.001 >= total ? 'wallet' : 'card';
			void loadProviders();
		}
	});

	async function createPayment(): Promise<void> {
		if (!planId || paying) return;
		paying = true;
		try {
			if (payMethod === 'wallet') {
				await payFromWallet({
					planId,
					months,
					devices,
					trafficIdx,
					lteIdx,
					promo: promoCode.trim() || undefined,
				});
				haptic('success');
				showToast(t('wallet.paySuccess'), 'check');
				await refreshSession();
				void refreshHistory();
				onclose();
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
			const method = provider.methods.includes(payMethod)
				? payMethod
				: (provider.methods[0] ?? 'sbp');

			const result = await purchase({
				planId,
				months,
				devices,
				trafficIdx,
				lteIdx,
				paymentMethod: method,
				provider: provider.id,
				email: cleanEmail,
				promo: promoCode.trim() || undefined,
				gift: mode === 'gift',
			});
			haptic('success');
			showToast(t('purchase.opened'), 'link');
			openExternal(result.paymentUrl);
			if (mode === 'gift' && result.giftLink) {
				try {
					await navigator.clipboard.writeText(result.giftLink);
					showToast('Ссылка на подарок скопирована', 'link');
				} catch {
					showToast(result.giftLink, 'info');
				}
			}
			watchOrder(result.orderId);
			onclose();
		} catch (error) {
			haptic('error');
			const message = error instanceof Error ? error.message : t('purchase.error');
			showToast(message, 'info');
		} finally {
			paying = false;
		}
	}

	function handleBackdropClick(e: MouseEvent): void {
		if (e.target === e.currentTarget) close();
	}

	function handleKeydown(e: KeyboardEvent): void {
		if (e.key === 'Escape') close();
	}

	const titles = $derived({
		buy: t('upgrade.buy'),
		upgrade: t('upgrade.upgrade'),
		renew: t('upgrade.renew'),
		gift: t('profile.giftFriend'),
	});
</script>

{#if open}
	<div
		class="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm"
		role="dialog"
		aria-modal="true"
		aria-labelledby="upgrade-title"
		transition:fade={{ duration: 300 }}
		onclick={handleBackdropClick}
		onkeydown={handleKeydown}
		tabindex="-1"
	>
		<div
			class="relative flex max-h-[92dvh] w-full max-w-[430px] flex-col overflow-y-auto rounded-t-[32px] border-t border-white/10 bg-[#161618] px-6 pt-5 pb-[max(env(safe-area-inset-bottom),24px)] shadow-2xl"
			transition:fly={{ y: 400, duration: 520, easing: quintOut }}
		>
			<!-- Indicator -->
			<div class="mb-4 flex justify-center">
				<div class="h-1 w-12 rounded-full bg-white/10"></div>
			</div>

			<!-- Header -->
			<div class="flex items-center justify-between">
				<h2 id="upgrade-title" class="font-display text-[26px] font-bold text-white uppercase tracking-tight">
					{titles[mode]}
				</h2>
				<button
					type="button"
					class="flex size-9 items-center justify-center rounded-full bg-white/5 text-white/40 transition-colors hover:text-white"
					onclick={close}
					aria-label={t('common.close')}
				>
					<CloseBold class="size-6" />
				</button>
			</div>

			{#if plan && planId}
				<div class="min-h-0 flex-1 overflow-y-auto">
					{#if step === 1}
						<!-- Comparison Cards -->
						<div class="mt-6 flex items-center gap-3">
						{#if mode === 'buy' || mode === 'gift'}
							<div class="flex-1 rounded-2xl bg-white/[0.04] border border-white/[0.06] p-4 flex flex-col items-center justify-center min-h-[90px]">
								<p class="text-center text-[13px] font-medium text-white/30 leading-snug">{t('upgrade.noPlan')}</p>
							</div>
						{:else}
							<!-- Current Plan -->
							<div class="flex-1 rounded-2xl bg-white/[0.04] border border-white/[0.06] p-4">
								<span class="text-[10px] font-bold uppercase tracking-wider text-white/30">{t('upgrade.now')}</span>
								<div class="mt-2">
									<h4 class="font-display text-[18px] font-bold text-white">{currentPlanId}</h4>
									<p class="text-[12px] text-white/50">{t('upgrade.active')}</p>
								</div>
							</div>
						{/if}

						<!-- Arrow -->
						<div class="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/5 text-white/20">
							<ArrowRightBold class="size-5" />
						</div>

						<!-- Target Plan -->
						<div class="flex-1 rounded-2xl bg-linear-to-br from-lime/20 to-lime/5 border border-lime/30 p-4 relative overflow-hidden">
							<div class="absolute inset-0 bg-radial from-lime/10 to-transparent opacity-50"></div>
							<span class="relative z-10 text-[10px] font-bold uppercase tracking-wider text-lime/80">
								{mode === 'renew' ? t('upgrade.renew') : t('upgrade.willBe')}
							</span>
							<div class="relative z-10 mt-2">
								<h4 class="font-display text-[18px] font-bold text-white">{planId}</h4>
								<p class="text-[12px] font-bold text-lime">{months} {t('tariffs.month')}</p>
							</div>
						</div>
						</div>

						<!-- Parameters Block -->
						<div class="mt-5 space-y-3.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
						<div class="flex justify-between items-center text-[13px]">
							<span class="text-white/40">{t('upgrade.activation')}</span>
							<span class="font-semibold text-white">
								{mode === 'renew' ? t('upgrade.afterCurrent') : t('upgrade.immediately')}
							</span>
						</div>
						<div class="flex justify-between items-center text-[13px]">
							<span class="text-white/40">{t('upgrade.validUntil')}</span>
							<span class="font-semibold text-white">
								{mode === 'renew' ? t('upgrade.afterCurrent') : t('upgrade.immediately')}
							</span>
						</div>
						<div class="h-px bg-white/5 w-full"></div>
						<div class="flex justify-between items-center text-[13px]">
							<span class="text-white/40">{t('upgrade.payable')}</span>
							<span class="font-bold text-lime">{formatNumber(total)} ₽</span>
						</div>
					</div>

						<div class="mt-5 flex gap-3 pb-2">
							<button
								type="button"
								class="tap flex-1 rounded-full bg-white/5 py-4 text-[15px] font-bold text-white/70 transition-colors hover:bg-white/10"
								onclick={close}
							>
								{t('upgrade.cancel')}
							</button>
							<button
								type="button"
								class="accent-btn tap flex-[1.5] rounded-full py-4 text-[15px] font-bold"
								onclick={() => (step = 2)}
							>
								{t('upgrade.continue')}
							</button>
						</div>
					{:else}
						<div class="mt-6 flex items-center gap-3">
							<button
								type="button"
								class="tap-sm flex size-9 items-center justify-center rounded-full bg-white/[0.06] text-white/70"
								aria-label={t('upgrade.backPlan')}
								onclick={() => (step = 1)}
							>
								<AltArrowLeftBold class="size-5" />
							</button>
							<div>
								<h3 class="text-[17px] font-semibold text-white">{t('upgrade.paymentMethod')}</h3>
								<p class="text-[12px] text-white/45">{t('upgrade.payable')}: {formatNumber(total)} ₽</p>
							</div>
						</div>

						{#if payMethod !== 'wallet'}
							<label class="mt-5 block text-[12px] font-medium text-white/50" for="plan-email">
								{t('topup.email')}
							</label>
							<input
								id="plan-email"
								bind:value={email}
								type="email"
								inputmode="email"
								autocomplete="email"
								class="mt-2 h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-[14px] text-white outline-none placeholder:text-white/25 focus:border-lime/50"
								placeholder={t('topup.enterEmail')}
							/>
							<p class="mt-1.5 text-[10px] text-white/30">{t('topup.emailHint')}</p>
						{/if}

						<label class="mt-5 block text-[12px] font-medium text-white/50" for="plan-promo">
							{t('topup.promo')}
						</label>
						<input
							id="plan-promo"
							bind:value={promoCode}
							class="mt-2 h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-[14px] text-white outline-none placeholder:text-white/25 focus:border-lime/50"
							placeholder={t('topup.enterPromo')}
							autocomplete="off"
						/>

						{#if mode !== 'gift'}
						<button
							type="button"
							class="mt-5 flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors {payMethod ===
							'wallet'
								? 'border-lime/50 bg-lime/10'
								: 'border-white/[0.08] bg-white/[0.03]'}"
							aria-pressed={payMethod === 'wallet'}
							onclick={() => (payMethod = 'wallet')}
						>
							<span
								class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-lime/10 text-lime"
							>
								<Wallet2Bold class="size-[18px]" />
							</span>
							<span class="min-w-0 flex-1">
								<span class="block text-[13px] font-bold text-white">
									{t('wallet.payFromBalance')}
								</span>
								<span
									class="mt-0.5 block text-[11px] {canPayFromWallet
										? 'text-white/45'
										: 'text-amber-300'}"
								>
									{t('wallet.balanceShort')}: {formatNumber(walletBalance)} ₽
								</span>
							</span>
							<span
								class="flex size-5 shrink-0 items-center justify-center rounded-full border {payMethod ===
								'wallet'
									? 'border-lime bg-lime'
									: 'border-white/20'}"
							>
								{#if payMethod === 'wallet'}
									<span class="size-2 rounded-full bg-night"></span>
								{/if}
							</span>
						</button>
						{/if}
						{#if payMethod === 'wallet' && !canPayFromWallet}
							<p class="mt-2 text-[11px] leading-relaxed text-amber-300">
								{t('wallet.insufficientHint', {
									amount: formatNumber(Math.max(0, total - walletBalance)),
								})}
								<a href={resolve('/topup')} class="font-semibold text-lime underline">
									{t('wallet.topup')}
								</a>
							</p>
						{/if}

						<p class="mt-5 mb-2 text-[11px] font-medium text-white/35">
							{t('wallet.orPayOnline')}
						</p>
						{#if activeProviders.length === 0}
							<p class="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3 text-[11px] text-white/45">
								{t('topup.gatewayPending')}
							</p>
						{:else}
							{#if activeProviders.length > 1}
								<p class="mb-2 text-[11px] font-medium text-white/35">
									{t('topup.provider')}
								</p>
								<div class="mb-3 grid grid-cols-2 gap-2.5">
									{#each activeProviders as provider (provider.id)}
										<button
											type="button"
											class="rounded-2xl border p-3 text-left transition-colors {providerId === provider.id
												? 'border-lime/50 bg-lime/10'
												: 'border-white/[0.08] bg-white/[0.03]'}"
											aria-pressed={providerId === provider.id}
											onclick={() => pickProvider(provider.id)}
										>
											<span class="block text-[12px] font-bold text-white">{provider.title}</span>
										</button>
									{/each}
								</div>
							{/if}
							<div class="grid grid-cols-2 gap-2.5">
								{#each availableMethods as method (method)}
									<button
										type="button"
										class="rounded-2xl border p-3 text-left transition-colors {payMethod === method
											? 'border-lime/50 bg-lime/10'
											: 'border-white/[0.08] bg-white/[0.03]'}"
										aria-pressed={payMethod === method}
										onclick={() => (payMethod = method)}
									>
										<span class="block text-[12px] font-bold text-white">
											{currentProvider?.title ?? ''}
										</span>
										<span class="mt-1 block text-[11px] text-white/45">
											{t('topup.' + method)}
										</span>
									</button>
								{/each}
							</div>
						{/if}

						<button
							type="button"
							class="accent-btn tap mt-6 w-full rounded-full py-4 text-[15px] font-bold disabled:opacity-60"
							disabled={paying ||
								(payMethod === 'wallet' && !canPayFromWallet) ||
								(payMethod !== 'wallet' &&
									(!currentProvider || !availableMethods.includes(payMethod)))}
							onclick={createPayment}
						>
							{paying
								? t('purchase.creating')
								: payMethod === 'wallet'
									? t('wallet.payWith', { amount: formatNumber(total) })
									: t('upgrade.pay', { amount: formatNumber(total) })}
						</button>
						<p class="mt-2 pb-2 text-center text-[10px] text-white/30">
							{t('purchase.secure')}
						</p>
					{/if}
				</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	.tap {
		transition: transform 0.2s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.2s ease;
	}
	.tap:active {
		transform: scale(0.96);
		opacity: 0.9;
	}
</style>
