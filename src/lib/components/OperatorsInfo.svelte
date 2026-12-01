<script lang="ts">
        /**
         * Пояснение по операторам LTE (открывается плюсом на карточке тарифа).
         */

        import { fade, scale } from 'svelte/transition';
        import { backOut } from 'svelte/easing';
        import CloseBold from '@solar-icons/svelte/bold/close';
        import InfoCircleBold from '@solar-icons/svelte/bold/info-circle';
        import { haptic } from '$lib/telegram';

        let { open = $bindable(false) }: { open?: boolean } = $props();

        function close(): void {
                haptic('light');
                open = false;
        }

        function onKeydown(event: KeyboardEvent): void {
                if (event.key === 'Escape' && open) close();
        }
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
        <div class="fixed inset-0 z-[60] flex items-center justify-center px-6">
                <button
                        type="button"
                        aria-label="Закрыть"
                        class="absolute inset-0 h-full w-full cursor-default bg-night/60 backdrop-blur-xl"
                        transition:fade={{ duration: 200 }}
                        onclick={close}
                ></button>

                <div
                        class="glass relative w-full max-w-[340px] rounded-[26px] p-5 shadow-[0_30px_90px_rgba(0,0,0,0.7)]"
                        in:scale={{ start: 0.9, duration: 320, easing: backOut }}
                        out:fade={{ duration: 160 }}
                        role="dialog"
                        aria-modal="true"
                        aria-label="Поддерживаемые операторы"
                >
                        <div class="flex items-start justify-between gap-3">
                                <span
                                        class="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-lime/10 text-lime"
                                >
                                        <InfoCircleBold class="size-[20px]" />
                                </span>
                                <button
                                        type="button"
                                        class="tap -mt-1 -mr-1 flex size-9 items-center justify-center rounded-full bg-white/[0.06] text-dim"
                                        aria-label="Закрыть"
                                        onclick={close}
                                >
                                        <CloseBold class="size-[16px]" />
                                </button>
                        </div>

                        <h3 class="mt-3 text-[16px] font-semibold tracking-tight">Операторы LTE</h3>
                        <p class="mt-2 text-[13.5px] leading-relaxed text-dim">
                                Поддерживаются почти все операторы — не только Билайн, Т2, Мегафон и МТС,
                                но и региональные. Доступность LTE-трафика у конкретного оператора
                                не гарантируется: она зависит от покрытия и политики оператора связи.
                        </p>

                        <button
                                type="button"
                                class="accent-btn tap mt-4 w-full rounded-2xl py-3 text-[14px] font-bold"
                                onclick={close}
                        >
                                Понятно
                        </button>
                </div>
        </div>
{/if}
