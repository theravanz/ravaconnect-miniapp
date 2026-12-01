<script lang="ts">
	import { resolve } from '$app/paths';
	import SubHeader from '$lib/components/SubHeader.svelte';
	import Wallet2Bold from '@solar-icons/svelte/bold/wallet-2';
	import ArrowUpBold from '@solar-icons/svelte/bold/arrow-up';
	import { ui } from '$lib/stores/app.svelte';
	import { t } from '$lib/i18n';
	import { formatDayMonth, formatNumber } from '$lib/utils/format';

	const referralIncome = $derived(
		ui.transactions
			.filter((transaction) => transaction.kind === 'referral' && transaction.status === 'completed')
			.reduce((total, transaction) => total + transaction.amount, 0),
	);

	function transactionType(kind: 'topup' | 'subscription' | 'referral'): string {
		return t(`history.${kind}`);
	}

	function transactionTitle(transaction: (typeof ui.transactions)[number]): string {
		if (!transaction.id.startsWith('seed-')) return transaction.title;
		return t(`history.${transaction.title}`);
	}
</script>

<svelte:head>
	<title>{t('brand.name')} — {t('nav.history')}</title>
</svelte:head>

<SubHeader title={t('history.title')} subtitle={t('history.subtitle')} />

<section class="mt-5 rounded-[24px] border border-lime/20 bg-lime/[0.06] p-5">
	<div class="flex items-center gap-3">
		<span class="flex size-10 items-center justify-center rounded-2xl bg-lime/10 text-lime">
			<Wallet2Bold class="size-[20px]" />
		</span>
		<div>
			<p class="text-[11px] text-dim">{t('history.balance')}</p>
			<p class="mt-0.5 font-display text-[24px] font-bold text-white">
				{formatNumber(ui.balance)}
			</p>
		</div>
	</div>
	<div class="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3">
		<span class="text-[12px] text-dim">{t('history.referralIncome')}</span>
		<span class="text-[13px] font-semibold text-lime">+{formatNumber(referralIncome)} ₽</span>
	</div>
</section>

<div class="mt-6 flex items-center justify-between">
	<h2 class="text-[15px] font-semibold text-fog">{t('history.operations')}</h2>
	<a href={resolve('/topup')} class="text-[12px] font-semibold text-lime">{t('history.topupAction')}</a>
</div>

<section class="mt-3 overflow-hidden rounded-[22px] border border-line bg-panel">
	{#if ui.transactions.length}
		{#each ui.transactions as transaction, index (transaction.id)}
			<article class="flex items-center gap-3 px-4 py-4 {index ? 'border-t border-line' : ''}">
				<span
					class="flex size-10 shrink-0 items-center justify-center rounded-2xl {transaction.amount >= 0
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
					<p class="truncate text-[13px] font-semibold text-fog">{transactionTitle(transaction)}</p>
					<p class="mt-1 text-[10px] text-dim">{transactionType(transaction.kind)} · {formatDayMonth(transaction.date)}</p>
				</div>
				<div class="shrink-0 text-right">
					<p class="text-[13px] font-bold {transaction.amount >= 0 ? 'text-lime' : 'text-fog'}">
						{transaction.amount > 0 ? '+' : transaction.amount < 0 ? '−' : ''}
						{formatNumber(Math.abs(transaction.amount))} ₽
					</p>
					<p class="mt-1 text-[10px] {transaction.status === 'pending' ? 'text-amber-300' : 'text-dim'}">
						{transaction.status === 'pending' ? t('history.pending') : t('history.completed')}
					</p>
				</div>
			</article>
		{/each}
	{:else}
		<p class="px-5 py-8 text-center text-[13px] text-dim">{t('history.empty')}</p>
	{/if}
</section>
