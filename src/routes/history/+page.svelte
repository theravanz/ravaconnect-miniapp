<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import SubHeader from '$lib/components/SubHeader.svelte';
	import Wallet2Bold from '@solar-icons/svelte/bold/wallet-2';
	import ArrowUpBold from '@solar-icons/svelte/bold/arrow-up';
	import CardBold from '@solar-icons/svelte/bold/card';
	import { refreshHistory, session } from '$lib/stores/session.svelte';
	import { t } from '$lib/i18n';
	import { formatDayMonth, formatNumber } from '$lib/utils/format';

	interface HistoryItem {
		id: string;
		title: string;
		kind: 'topup' | 'subscription' | 'referral';
		amount: number;
		status: 'pending' | 'completed' | 'failed';
		date: string | number;
	}

	onMount(() => {
		void refreshHistory();
	});

	/* Только реальные платежи из базы бота. */
	const items = $derived<HistoryItem[]>(
		(session.history ?? []).map((payment) => ({
			id: payment.id,
			title:
				payment.kind === 'topup'
					? t('history.topup')
					: payment.kind === 'referral'
						? t('history.referral')
						: t('history.subscription'),
			kind:
				payment.kind === 'topup'
					? 'topup'
					: payment.kind === 'referral'
						? 'referral'
						: 'subscription',
			amount: payment.kind === 'topup' ? Number(payment.amount) : -Number(payment.amount),
			status:
				payment.status === 'paid'
					? 'completed'
					: payment.status === 'pending' || payment.status === 'created'
						? 'pending'
						: 'failed',
			date: payment.createdAt,
		})),
	);

	const referralBalance = $derived(session.payload?.user.referralBalance ?? 0);
	const walletBalance = $derived(session.payload?.user.walletBalance ?? 0);

	function statusLabel(status: HistoryItem['status']): string {
		if (status === 'pending') return t('history.pending');
		if (status === 'failed') return t('history.failed');
		return t('history.completed');
	}
</script>

<svelte:head>
	<title>{t('brand.name')} — {t('nav.history')}</title>
</svelte:head>

<SubHeader title={t('history.title')} subtitle={t('history.subtitle')} />

<section class="mt-5 rounded-[24px] border border-lime/20 bg-lime/[0.06] p-5">
	<div class="flex items-start justify-between gap-3">
		<div class="flex items-center gap-3">
			<span class="flex size-10 items-center justify-center rounded-2xl bg-lime/10 text-lime">
				<Wallet2Bold class="size-[20px]" />
			</span>
			<div>
				<p class="text-[11px] text-dim">{t('wallet.balance')}</p>
				<p class="mt-0.5 font-display text-[24px] font-bold text-white">
					{formatNumber(walletBalance)} ₽
				</p>
			</div>
		</div>
		<a
			href={resolve('/topup')}
			class="tap shrink-0 rounded-full bg-lime px-3.5 py-2 text-[11px] font-bold text-night"
		>
			{t('wallet.topup')}
		</a>
	</div>

	<div class="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3">
		<span class="text-[12px] text-dim">{t('history.referralBalance')}</span>
		<span class="text-[13px] font-semibold text-lime">{formatNumber(referralBalance)} ₽</span>
	</div>

	<a
		href={resolve('/tariffs')}
		class="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-3"
	>
		<span class="text-[12px] text-dim">{t('history.paySubscription')}</span>
		<span class="flex items-center gap-1 text-[13px] font-semibold text-lime">
			<CardBold class="size-4" />
			{t('nav.tariffs')}
		</span>
	</a>
</section>

<div class="mt-6 flex items-center justify-between">
	<h2 class="text-[15px] font-semibold text-fog">{t('history.operations')}</h2>
</div>

<section class="mt-3 overflow-hidden rounded-[22px] border border-line bg-panel">
	{#if items.length}
		{#each items as transaction, index (transaction.id)}
			<article class="flex items-center gap-3 px-4 py-4 {index ? 'border-t border-line' : ''}">
				<span
					class="flex size-10 shrink-0 items-center justify-center rounded-2xl {transaction.amount >=
					0
						? 'bg-lime/10 text-lime'
						: 'bg-white/[0.06] text-fog'}"
				>
					{#if transaction.kind === 'referral'}
						<ArrowUpBold class="size-[18px]" />
					{:else}
						<Wallet2Bold class="size-[18px]" />
					{/if}
				</span>
				<div class="min-w-0 flex-1">
					<p class="truncate text-[13px] font-semibold text-fog">{transaction.title}</p>
					<p class="mt-1 text-[10px] text-dim">
						{t(`history.${transaction.kind}`)} · {formatDayMonth(transaction.date)}
					</p>
				</div>
				<div class="shrink-0 text-right">
					<p class="text-[13px] font-bold {transaction.amount >= 0 ? 'text-lime' : 'text-fog'}">
						{transaction.amount > 0 ? '+' : transaction.amount < 0 ? '−' : ''}
						{formatNumber(Math.abs(transaction.amount))} ₽
					</p>
					<p
						class="mt-1 text-[10px] {transaction.status === 'pending'
							? 'text-amber-300'
							: transaction.status === 'failed'
								? 'text-red-300'
								: 'text-dim'}"
					>
						{statusLabel(transaction.status)}
					</p>
				</div>
			</article>
		{/each}
	{:else}
		<p class="px-5 py-8 text-center text-[13px] text-dim">{t('history.empty')}</p>
	{/if}
</section>
