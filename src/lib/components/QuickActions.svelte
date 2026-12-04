<script lang="ts">
	import Wallet2Bold from '@solar-icons/svelte/bold/wallet-2';
	import HistoryBold from '@solar-icons/svelte/bold/history';
	import CardBold from '@solar-icons/svelte/bold/card';
	import DevicesBold from '@solar-icons/svelte/bold/devices';
	import AltArrowRightBold from '@solar-icons/svelte/bold/alt-arrow-right';
	import { resolve } from '$app/paths';
	import { haptic } from '$lib/telegram';
	import { session } from '$lib/stores/session.svelte';
	import { formatNumber } from '$lib/utils/format';
	import SubCard from './SubCard.svelte';
	import type { SubscriptionBundle } from '$lib/types';
	import { t } from '$lib/i18n';

	let { bundle }: { bundle: SubscriptionBundle } = $props();

	const walletBalance = $derived(session.payload?.user.walletBalance ?? 0);

	type ActionRoute = '/devices' | '/history' | '/tariffs';

	const actions: { href: ActionRoute; label: string; icon: typeof Wallet2Bold }[] = [
		{ href: '/devices', label: 'nav.devices', icon: DevicesBold },
		{ href: '/history', label: 'nav.history', icon: HistoryBold },
		{ href: '/tariffs', label: 'nav.tariffs', icon: CardBold },
	];
</script>

<!-- внешний прямоугольник с закруглёнными гранями: карта + 3 кнопки -->
<section class="rounded-[28px] border border-line bg-panel p-3" data-no-impulse>
	<SubCard {bundle} />

	<div class="mt-3 grid grid-cols-3 gap-2.5">
		{#each actions as action (action.href)}
			{@const Icon = action.icon}
			<a
				href={resolve(action.href)}
				class="tap flex flex-col items-center gap-2 rounded-[20px] bg-raised py-3.5 ring-1 ring-white/[0.05] ring-inset transition-colors duration-200 hover:bg-white/[0.06]"
				onclick={() => haptic('light')}
			>
				<Icon class="size-[21px] text-lime" />
				<span class="text-[12px] font-medium text-dim">{t(action.label)}</span>
			</a>
		{/each}
	</div>

	<a
		href={resolve('/topup')}
		class="tap mt-2.5 flex items-center justify-between rounded-[18px] bg-raised px-4 py-3 ring-1 ring-white/[0.05] ring-inset"
		onclick={() => haptic('light')}
	>
		<span class="flex items-center gap-2.5">
			<span class="flex size-8 items-center justify-center rounded-xl bg-lime/10 text-lime">
				<Wallet2Bold class="size-[17px]" />
			</span>
			<span class="text-[12px] font-medium text-dim">{t('wallet.balanceShort')}</span>
		</span>
		<span class="flex items-center gap-1.5 text-[13px] font-bold text-lime">
			{formatNumber(walletBalance)} ₽
			<AltArrowRightBold class="size-4" />
		</span>
	</a>
</section>
