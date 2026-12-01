<script lang="ts">
        import Wallet2Bold from '@solar-icons/svelte/bold/wallet-2';
        import HistoryBold from '@solar-icons/svelte/bold/history';
        import PercentBold from '@solar-icons/svelte/bold/percent';
        import { resolve } from '$app/paths';
        import { haptic } from '$lib/telegram';
        import SubCard from './SubCard.svelte';
        import type { SubscriptionBundle } from '$lib/types';

        let { bundle }: { bundle: SubscriptionBundle } = $props();

        type ActionRoute = '/topup' | '/history' | '/tariffs';

        const actions: { href: ActionRoute; label: string; icon: typeof Wallet2Bold }[] = [
                { href: '/topup', label: 'Пополнить', icon: Wallet2Bold },
                { href: '/history', label: 'История', icon: HistoryBold },
                { href: '/tariffs', label: 'Тарифы', icon: PercentBold },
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
                                <span class="text-[12px] font-medium text-dim">{action.label}</span>
                        </a>
                {/each}
        </div>
</section>
