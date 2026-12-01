<script lang="ts">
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
        import PixelBackground from '$lib/components/PixelBackground.svelte';
        import Toast from '$lib/components/Toast.svelte';
        import { initTelegram } from '$lib/telegram';
        import { closeMenu, ui } from '$lib/stores/app.svelte';
        import { fireImpulse } from '$lib/stores/pixels.svelte';

        let { children } = $props();

        $effect(() => {
                initTelegram();
        });

        /* блокируем прокрутку фона, пока открыто меню или шторка */
        $effect(() => {
                document.body.style.overflow = ui.menuOpen || ui.sheetOpen ? 'hidden' : '';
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
        });

        /* клик по пустому месту — импульс по пиксельному фону */
        function onWindowClick(event: MouseEvent): void {
                const target = event.target as HTMLElement | null;
                if (!target) return;
                if (target.closest('button, a, input, select, textarea, label, [data-no-impulse]')) return;
                fireImpulse(event.clientX, event.clientY, 1);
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
        <OperatorsInfo bind:open={ui.operatorsOpen} />

        <MenuOverlay />
        <Toast />
</div>
