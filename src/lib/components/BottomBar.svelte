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
        import HomeSmileBold from '@solar-icons/svelte/bold/home-smile';
        import CardBold from '@solar-icons/svelte/bold/card';
        import DevicesBold from '@solar-icons/svelte/bold/devices';
        import UserRoundedBold from '@solar-icons/svelte/bold/user-rounded';
        import CloseBold from '@solar-icons/svelte/bold/close-circle';
        import AltArrowRightBold from '@solar-icons/svelte/bold/alt-arrow-right';
        import { haptic } from '$lib/telegram';
        import { ui } from '$lib/stores/app.svelte';
        import { t } from '$lib/i18n';

        let { pressed = false }: { pressed?: boolean } = $props();

        type TabRoute = '/' | '/tariffs' | '/devices' | '/profile';

        const tabs: { href: TabRoute; label: string; icon: typeof HomeSmileBold }[] = [
                { href: '/', label: 'nav.home', icon: HomeSmileBold },
                { href: '/tariffs', label: 'nav.tariffs', icon: CardBold },
                { href: '/devices', label: 'nav.devices', icon: DevicesBold },
                { href: '/profile', label: 'nav.profile', icon: UserRoundedBold },
        ];

        function isActive(href: string): boolean {
                return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
        }
</script>

<nav
        class="dock pointer-events-none fixed inset-x-0 bottom-0 z-40 flex transform-gpu flex-col items-center gap-2.5 px-4 pb-[max(env(safe-area-inset-bottom),12px)] transition-[transform,scale,filter] duration-[520ms] ease-ios {pressed
                ? 'scale-[0.93] blur-[6px]'
                : ''}"
        aria-label={t('nav.primary')}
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
                                aria-label={t('purchase.cancel')}
                                onclick={() => {
                                        haptic('light');
                                        cta.dismiss();
                                }}
                        >
                                <CloseBold class="size-[22px]" />
                        </button>

                        <button
                                type="button"
                                class="accent-btn tap flex h-[58px] min-w-0 flex-1 items-center gap-2 rounded-[22px] px-3 sm:gap-3 sm:px-4"
                                onclick={() => cta.action()}
                        >
                                {#key cta.id}
                                        <span class="flex min-w-0 flex-1 flex-col items-start" in:fly={{ y: 6, duration: 220 }}>
                                                <span class="truncate text-[14px] leading-tight font-bold sm:text-[15.5px]">{cta.title}</span>
                                                <span class="truncate text-[10px] leading-tight font-medium opacity-90 max-[360px]:hidden sm:text-[11.5px]">
                                                        {cta.subtitle}
                                                </span>
                                        </span>
                                        {#if cta.price}
                                                <span
                                                        class="max-[390px]:hidden shrink-0 font-display text-[17px] font-bold tracking-tight"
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
                                        class="hotbar-tab tap-sm flex flex-1 flex-col items-center gap-1 rounded-[20px] py-2"
                                >
                                        <span
                                                class="flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200 {active
                                                        ? 'bg-lime/15'
                                                        : ''}"
                                        >
                                                <Icon
                                                        class="hotbar-icon transition-colors duration-200 {active
                                                                ? 'size-[22px] text-lime'
                                                                : 'size-[21px] text-faint'}"
                                                />
                                        </span>
                                        <span
                                                class="text-[10.5px] font-medium transition-colors duration-200 {active
                                                        ? 'text-lime'
                                                        : 'text-faint'}"
                                        >
                                                {t(tab.label)}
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

        :global(.hotbar-icon) {
                transition:
                        color 180ms ease,
                        transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .hotbar-tab:active :global(.hotbar-icon) {
                transform: scale(0.82) rotate(-8deg);
        }

        .hotbar-tab[aria-current='page'] :global(.hotbar-icon) {
                animation: hotbar-icon-enter 420ms cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        @keyframes hotbar-icon-enter {
                0% {
                        transform: scale(0.72) translateY(3px);
                }
                70% {
                        transform: scale(1.14) translateY(-1px);
                }
                100% {
                        transform: scale(1) translateY(0);
                }
        }
</style>
