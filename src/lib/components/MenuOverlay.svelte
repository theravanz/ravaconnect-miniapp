<script lang="ts">
        import { fade, fly } from 'svelte/transition';
        import { backOut, cubicOut } from 'svelte/easing';
        import { resolve } from '$app/paths';
        import { closeMenu, ui } from '$lib/stores/app.svelte';
        import QuestionCircleBold from '@solar-icons/svelte/bold/question-circle';
        import ShieldMinimalisticBold from '@solar-icons/svelte/bold/shield-minimalistic';
        import DocumentTextBold from '@solar-icons/svelte/bold/document-text';
        import RotateAnticlockwiseBold from '@solar-icons/svelte/bold/rotate-anticlockwise';
        import AltArrowRightBold from '@solar-icons/svelte/bold/alt-arrow-right';
        import { t } from '$lib/i18n';

        const items = [
                { slug: 'help', label: 'menu.help', icon: QuestionCircleBold },
                { slug: 'privacy', label: 'menu.privacy', icon: ShieldMinimalisticBold },
                { slug: 'offer', label: 'menu.offer', icon: DocumentTextBold },
                { slug: 'refund', label: 'menu.refund', icon: RotateAnticlockwiseBold },
        ];

        function onKeydown(event: KeyboardEvent) {
                if (event.key === 'Escape') closeMenu();
        }
</script>

<svelte:window onkeydown={onKeydown} />

{#if ui.menuOpen}
        <div class="fixed inset-0 z-50">
                <!-- весь фон блюрится, акцент на окне меню -->
                <button
                        type="button"
                        aria-label={t('menu.close')}
                        class="absolute inset-0 h-full w-full cursor-default bg-night/55 backdrop-blur-2xl"
                        transition:fade={{ duration: 240 }}
                        onclick={closeMenu}
                ></button>

                <div
                        class="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+72px)]"
                        in:fly={{ y: -18, duration: 340, easing: backOut }}
                        out:fly={{ y: -10, duration: 150 }}
                >
                        <nav
                                class="overflow-hidden rounded-[26px] border border-line bg-panel/85 shadow-[0_28px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
                                aria-label={t('menu.sections')}
                        >
                                {#each items as item, i (item.slug)}
                                        {@const Icon = item.icon}
                                        <a
                                                href={resolve('/docs/[slug]', { slug: item.slug })}
                                                class="group flex items-center gap-3.5 px-4 py-4 transition-colors duration-200 hover:bg-white/[0.04] {i >
                                                0
                                                        ? 'border-t border-line'
                                                        : ''}"
                                                in:fly={{ y: 10, duration: 260, delay: 90 + i * 45, easing: cubicOut }}
                                                onclick={closeMenu}
                                        >
                                                <span
                                                        class="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-lime/10 text-lime transition-transform duration-200 group-active:scale-90"
                                                >
                                                        <Icon class="size-[18px]" />
                                                </span>
                                                <span class="flex-1 text-[14.5px] leading-snug font-medium">{t(item.label)}</span>
                                                <AltArrowRightBold class="size-4 shrink-0 text-faint" />
                                        </a>
                                {/each}
                        </nav>
                        <p class="mt-4 text-center text-[11px] font-medium tracking-wide text-faint">
                                {t('menu.build')}
                        </p>
                </div>
        </div>
{/if}
