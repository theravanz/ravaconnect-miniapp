<script lang="ts">
	/**
	 * Модальное окно покупки / апгрейда / продления тарифа.
	 */
	import { fade, fly } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import CloseBold from '@solar-icons/svelte/bold/close';
	import ArrowRightBold from '@solar-icons/svelte/bold/arrow-right';
	import AltArrowLeftBold from '@solar-icons/svelte/bold/alt-arrow-left';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import {
		addWalletTransaction,
		savePendingPayment,
		showToast,
		ui,
		type PaymentMethod,
	} from '$lib/stores/app.svelte';
	import { haptic } from '$lib/telegram';
	import { t } from '$lib/i18n';
	import { formatNumber } from '$lib/utils/format';
	import { type PlanId, type DurationMonths, PLANS, planPricing, CUSTOM_RANGE } from '$lib/tariffs';

	interface Props {
		open: boolean;
		onclose: () => void;
		mode: 'buy' | 'upgrade' | 'renew';
		planId: PlanId | null;
		months: DurationMonths;
		currentPlanId?: PlanId | null;
		monthly?: number;
	}

	let { 
		open, 
		onclose, 
		mode, 
		planId, 
		months, 
		currentPlanId,
		monthly
	}: Props = $props();

	let step = $state<1 | 2>(1);
	let promoCode = $state('');
	let paymentMethod = $state<PaymentMethod>('card');

	// Безопасное получение данных плана
	const plan = $derived.by(() => {
		if (!planId) return null;
		if (planId === 'CUSTOM')
			return { id: 'CUSTOM' as const, monthly: monthly ?? CUSTOM_RANGE.min };
		return PLANS[planId] || null;
	});
	
	// Вычисляем цену только если план определен
	const pricing = $derived.by(() => {
		if (!plan || !planId) return { total: 0, benefit: 0, rate: 0 };
		return planPricing(plan.monthly, planId, months);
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

	$effect(() => {
		if (open) {
			step = 1;
			promoCode = '';
			paymentMethod = 'card';
		}
	});

	const shortfall = $derived(Math.max(0, pricing.total - ui.balance));

	function payFromBalance(): void {
		ui.balance -= pricing.total;
		addWalletTransaction({
			title: `${t(mode === 'renew' ? 'upgrade.renew' : 'history.subscription')} ${planId} · ${t('tariffs.months', { count: months })}`,
			amount: -pricing.total,
			kind: 'subscription',
			status: 'completed',
		});
		haptic('success');
		showToast(t('purchase.payBalance'), 'check');
		onclose();
	}

	function createPayment(): void {
		const title = `${t(mode === 'renew' ? 'upgrade.renew' : 'tariffs.title')} ${planId} · ${t('tariffs.months', { count: months })}`;
		const id = `payment-${Date.now()}`;
		savePendingPayment({
			id,
			amount: shortfall,
			title,
			method: paymentMethod,
			status: 'pending',
		});
		addWalletTransaction({
			title: `${title} · ${paymentMethodLabel(paymentMethod)}`,
			amount: -shortfall,
			kind: 'subscription',
			status: 'pending',
		});
		haptic('medium');
		onclose();
		void goto(resolve('/topup'));
	}

	function paymentMethodLabel(method: PaymentMethod): string {
		return {
			card: `PLATEGA · ${t('topup.card')}`,
			sbp: `PLATEGA · ${t('topup.sbp')}`,
			stars: `TELEGRAM ${t('topup.stars')}`,
			crypto: `${t('topup.crypto')} 2328`,
		}[method];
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
						{#if mode === 'buy'}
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
							<span class="font-bold text-lime">{formatNumber(pricing.total)} ₽</span>
						</div>
						<div class="flex justify-between items-center text-[13px]">
							<span class="text-white/40">{t('upgrade.notEnough')}</span>
							<span class="font-bold text-lime">{formatNumber(shortfall)} ₽</span>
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
								onclick={() => {
									if (shortfall === 0) payFromBalance();
									else step = 2;
								}}
							>
								{shortfall === 0
									? `${t('upgrade.payBalance')} · ${formatNumber(pricing.total)} ₽`
									: t('upgrade.continue')}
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
								<p class="text-[12px] text-white/45">{t('upgrade.missingAmount', { amount: formatNumber(shortfall) })}</p>
							</div>
						</div>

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

						<div class="mt-5 grid grid-cols-2 gap-2.5">
							{#each [
								{ id: 'card', title: 'PLATEGA', subtitle: t('topup.card') },
								{ id: 'sbp', title: 'PLATEGA', subtitle: t('topup.sbp') },
								{ id: 'stars', title: 'TELEGRAM', subtitle: t('topup.stars') },
								{ id: 'crypto', title: t('topup.crypto'), subtitle: '2328' },
							] as method (method.id)}
								<button
									type="button"
									class="rounded-2xl border p-3 text-left transition-colors {paymentMethod === method.id
										? 'border-lime/50 bg-lime/10'
										: 'border-white/[0.08] bg-white/[0.03]'}"
									aria-pressed={paymentMethod === method.id}
									onclick={() => (paymentMethod = method.id as PaymentMethod)}
								>
									<span class="block text-[12px] font-bold text-white">{method.title}</span>
									<span class="mt-1 block text-[11px] text-white/45">{method.subtitle}</span>
								</button>
							{/each}
						</div>

						<button
							type="button"
							class="accent-btn tap mt-6 w-full rounded-full py-4 text-[15px] font-bold"
							onclick={createPayment}
						>
							{t('upgrade.pay', { amount: formatNumber(shortfall) })}
						</button>
						<p class="mt-2 pb-2 text-center text-[10px] text-white/30">
							{t('upgrade.demo')}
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
