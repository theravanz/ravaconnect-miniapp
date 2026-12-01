<script lang="ts">
        /**
         * Нижний док, закреплённый к экрану (position: fixed, вне «глубинного» шелла с transform).
         * Состоит из двух этажей:
         *  - сверху (опционально) — кнопка покупки выбранного тарифа (ui.purchase);
         *  - снизу — hotbar с вкладками.
         * Док растёт вверх от нижнего края, поэтому появление кнопки не сдвигает hotbar.
         */
        import { page } from '$app/state';
        import { resolve } from '$app/paths';
        import { fly } from 'svelte/transition';
        import { cubicOut } from 'svelte/easing';
        import HomeAngle2Bold from '@solar-icons/svelte/bold/home-angle-2';
        import PercentBold from '@solar-icons/svelte/bold/percent';
        import DevicesBold from '@solar-icons/svelte/bold/devices';
        import UserRoundedBold from '@solar-icons/svelte/bold/user-rounded';
        import CloseBold from '@solar-icons/svelte/bold/close-circle';
        import AltArrowRightBold from '@solar-icons/svelte/bold/alt-arrow-right';
        import { haptic } from '$lib/telegram';
        import { ui } from '$lib/stores/app.svelte';

        let { pressed = false }: { pressed?: boolean } = $props();

        type TabRoute = '/' | '/tariffs' | '/devices' | '/profile';

        const tabs: { href: TabRoute; label: string; icon: typeof HomeAngle2Bold }[] = [
                { href: '/', label: 'Главная', icon: HomeAngle2Bold },
                { href: '/tariffs', label: 'Тарифы', icon: PercentBold },
                { href: '/devices', label: 'Устройства', icon: DevicesBold },
                { href: '/profile', label: 'Профиль', icon: UserRoundedBold },
        ];

        function isActive(href: string): boolean {
                return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
        }
</script>

<nav
        class="dock pointer-events-none fixed inset-x-0 bottom-0 z-40 flex transform-gpu flex-col items-center gap-2.5 px-4 pb-[max(env(safe-area-inset-bottom),12px)] transition-[transform,scale,filter] duration-[520ms] ease-ios {pressed
                ? 'scale-[0.93] blur-[6px]'
                : ''}"
        aria-label="Основная навигация"
>
        <!-- ───── кнопка покупки над hotbar ───── -->
        {#if ui.purchase}
                {@const cta = ui.purchase}
                <div
                        class="pointer-events-auto flex w-full max-w-[398px] items-stretch gap-2"
                        transition:fly={{ y: 24, duration: 340, easing: cubicOut }}
                        data-no-impulse
                >
                        <button
                                type="button"
                                class="glass tap-sm flex w-[58px] shrink-0 items-center justify-center rounded-[22px] text-dim shadow-[0_14px_44px_rgba(0,0,0,0.55)]"
                                aria-label="Отменить выбор тарифа"
                                onclick={() => {
                                        haptic('light');
                                        cta.dismiss();
                                }}
                        >
                                <CloseBold class="size-[22px]" />
                        </button>

                        <button
                                type="button"
                                class="accent-btn tap flex h-[58px] min-w-0 flex-1 items-center gap-3 rounded-[22px] pr-4 pl-5"
                                onclick={() => cta.action()}
                        >
                                {#key cta.id}
                                        <span class="flex min-w-0 flex-1 flex-col items-start" in:fly={{ y: 6, duration: 220 }}>
                                                <span class="truncate text-[15.5px] leading-tight font-bold">{cta.title}</span>
                                                <span class="truncate text-[11.5px] leading-tight font-medium opacity-90">
                                                        {cta.subtitle}
                                                </span>
                                        </span>
                                        {#if cta.price}
                                                <span
                                                        class="shrink-0 font-display text-[17px] font-bold tracking-tight"
                                                        in:fly={{ y: 6, duration: 220 }}
                                                >
                                                        {cta.price}
                                                </span>
                                        {/if}
                                {/key}
                                <AltArrowRightBold class="size-[18px] shrink-0 opacity-90" />
                        </button>
                </div>
        {/if}

        <!-- ───── hotbar ───── -->
        <div
                class="pointer-events-auto w-full max-w-[398px] rounded-[26px] border border-line bg-panel/85 shadow-[0_14px_44px_rgba(0,0,0,0.6)] backdrop-blur-2xl"
        >
                <div class="flex items-stretch px-1.5 py-1.5">
                        {#each tabs as tab (tab.href)}
                                {@const Icon = tab.icon}
                                {@const active = isActive(tab.href)}
                                <a
                                        href={resolve(tab.href)}
                                        aria-current={active ? 'page' : undefined}
                                        onclick={() => haptic('light')}
                                        class="tap-sm flex flex-1 flex-col items-center gap-1 rounded-[20px] py-2"
                                >
                                        <span
                                                class="flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200 {active
                                                        ? 'bg-lime/15'
                                                        : ''}"
                                        >
                                                <Icon
                                                        class="transition-colors duration-200 {active
                                                                ? 'size-[22px] text-lime'
                                                                : 'size-[21px] text-faint'}"
                                                />
                                        </span>
                                        <span
                                                class="text-[10.5px] font-medium transition-colors duration-200 {active
                                                        ? 'text-lime'
                                                        : 'text-faint'}"
                                        >
                                                {tab.label}
                                        </span>
                                </a>
                        {/each}
                </div>
        </div>
</nav>

<style>
        /* отдельный композитный слой: док не «плывёт» при прокрутке и оверскролле в WebView */
        .dock {
                -webkit-backface-visibility: hidden;
                backface-visibility: hidden;
        }
</style>
