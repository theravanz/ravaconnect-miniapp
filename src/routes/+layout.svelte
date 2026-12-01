<script lang="ts">
        import { onMount } from 'svelte';
        import '../app.css';
        import '@fontsource-variable/inter';
        import '@fontsource-variable/unbounded';
        import { page } from '$app/state';
        import { fly } from 'svelte/transition';
        import { cubicOut } from 'svelte/easing';
        import BottomBar from '$lib/components/BottomBar.svelte';
        import MenuOverlay from '$lib/components/MenuOverlay.svelte';
        import CustomSheet from '$lib/components/CustomSheet.svelte';
        import OperatorsInfo from '$lib/components/OperatorsInfo.svelte';
        import UpgradeSheet from '$lib/components/UpgradeSheet.svelte';
        import TrafficDetailSheet from '$lib/components/TrafficDetailSheet.svelte';
        import NotificationsSheet from '$lib/components/NotificationsSheet.svelte';
        import PixelBackground from '$lib/components/PixelBackground.svelte';
        import Toast from '$lib/components/Toast.svelte';
        import { haptic, initTelegram } from '$lib/telegram';
        import { closeMenu, ui, type Language, type Theme } from '$lib/stores/app.svelte';
        import { fireImpulse } from '$lib/stores/pixels.svelte';

        let { children } = $props();
        let preferencesLoaded = $state(false);

        $effect(() => {
                initTelegram();
        });

        onMount(() => {
                try {
                        const language = window.localStorage.getItem('rava-language');
                        const theme = window.localStorage.getItem('rava-theme');
                        const newsletters = window.localStorage.getItem('rava-newsletters');
                        if (language === 'ru' || language === 'en' || language === 'de') {
                                ui.language = language as Language;
                        }
                        if (theme === 'system' || theme === 'dark' || theme === 'light') {
                                ui.theme = theme as Theme;
                        }
                        if (newsletters !== null) ui.notificationsEnabled = newsletters === 'true';
                } catch (error) {
                        console.error('[settings] не удалось загрузить сохранённые настройки:', error);
                }
                preferencesLoaded = true;

                const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
                const updateSystemTheme = () => {
                        if (ui.theme === 'system') {
                                document.documentElement.dataset.theme = colorScheme.matches ? 'dark' : 'light';
                        }
                };
                colorScheme.addEventListener('change', updateSystemTheme);
                return () => colorScheme.removeEventListener('change', updateSystemTheme);
        });

        $effect(() => {
                if (!preferencesLoaded) return;
                const { language, theme, notificationsEnabled } = ui;
                const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
                document.documentElement.lang = language;
                document.documentElement.dataset.theme =
                        theme === 'system' ? (colorScheme.matches ? 'dark' : 'light') : theme;
                document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute(
                        'content',
                        theme === 'light' || (theme === 'system' && !colorScheme.matches)
                                ? '#ffffff'
                                : '#0a0b08',
                );
                try {
                        window.localStorage.setItem('rava-language', language);
                        window.localStorage.setItem('rava-theme', theme);
                        window.localStorage.setItem('rava-newsletters', String(notificationsEnabled));
                } catch (error) {
                        console.error('[settings] не удалось сохранить настройки:', error);
                }
        });

        /* блокируем прокрутку фона, пока открыто меню или шторка */
        $effect(() => {
                document.body.style.overflow =
                        ui.menuOpen || ui.sheetOpen || ui.notificationsOpen ? 'hidden' : '';
                return () => {
                        document.body.style.overflow = '';
                };
        });

        /* смена страницы закрывает все оверлеи */
        $effect(() => {
                const _pathname = page.url.pathname; // подписка на смену маршрута
                closeMenu();
                ui.sheetOpen = false;
                ui.customSheetOpen = false;
                ui.operatorsOpen = false;
                ui.purchaseSheet = null;
                ui.trafficSheet = null;
                ui.notificationsOpen = false;
        });

        /* клик по пустому месту — импульс по пиксельному фону */
        function onWindowClick(event: MouseEvent): void {
                const target = event.target as Element | null;
                if (!target) return;
                const control = target.closest(
                        'button, a, input, select, textarea, label, [role="button"], [role="slider"]',
                );
                if (control) haptic('light');
                if (target.closest('button, a, input, select, textarea, label, [data-no-impulse]')) return;
                fireImpulse(event.clientX, event.clientY, 0.3);
        }

        const tabsVisible = $derived(
                ['/', '/tariffs', '/devices', '/profile'].some((p) => page.url.pathname === p),
        );

        /* iOS-динамика шторки: контент уходит вглубь, блюрится и затемняется */
        const shellStyle = $derived(
                ui.sheetOpen
                        ? 'transform: scale(0.93) translateY(12px); filter: blur(10px) brightness(0.72);'
                        : 'transform: scale(1) translateY(0); filter: blur(0px) brightness(1);',
        );
</script>

<svelte:window onclick={onWindowClick} />

<div class="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-4">
        <PixelBackground />

        <div
                class="relative z-10 transition-[transform,filter] duration-[520ms] ease-ios will-change-transform"
                style={shellStyle}
        >
                {#key page.url.pathname}
                        <main
                                class="flex-1 pt-3 pb-36"
                                in:fly={{ y: 12, duration: 280, easing: cubicOut, delay: 30 }}
                        >
                                {@render children()}
                        </main>
                {/key}
        </div>

        {#if tabsVisible}
                <BottomBar pressed={ui.sheetOpen} />
        {/if}

        <!-- оверлеи вне «глубинного» шелла: blur/shell их не задевает -->
        <CustomSheet open={ui.customSheetOpen} onclose={() => (ui.customSheetOpen = false)} />
        {#if ui.purchaseSheet}
                {@const purchase = ui.purchaseSheet}
                <UpgradeSheet
                        open={true}
                        onclose={() => (ui.purchaseSheet = null)}
                        mode={purchase.mode}
                        planId={purchase.planId}
                        months={purchase.months}
                        currentPlanId={purchase.currentPlanId}
                        monthly={purchase.monthly}
                />
        {/if}
        <OperatorsInfo bind:open={ui.operatorsOpen} />
        <TrafficDetailSheet />
        <NotificationsSheet />

        <MenuOverlay />
        <Toast />
</div>
