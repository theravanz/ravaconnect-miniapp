<script lang="ts">
        import BoltBold from '@solar-icons/svelte/bold/bolt';
        import { expiryDisplay, formatDayMonth } from '$lib/utils/format';
        import type { SubscriptionBundle } from '$lib/types';

        let { bundle }: { bundle: SubscriptionBundle } = $props();

        const totalDays = $derived(
                Math.max(0, Math.ceil((new Date(bundle.expiresAt).getTime() - Date.now()) / 86_400_000)),
        );
        const display = $derived(expiryDisplay(totalDays));
        const until = $derived(formatDayMonth(bundle.expiresAt));

        /* счётчик «прокручивается» от нуля при появлении карточки */
        let shown = $state(-1);

        $effect(() => {
                const target = display.value;
                const start = performance.now();
                const duration = 650;
                let raf = 0;
                const tick = (t: number) => {
                        const p = Math.min(1, (t - start) / duration);
                        shown = Math.round(target * (1 - Math.pow(1 - p, 3)));
                        if (p < 1) raf = requestAnimationFrame(tick);
                };
                raf = requestAnimationFrame(tick);
                return () => cancelAnimationFrame(raf);
        });

        const shownValue = $derived(shown < 0 ? display.value : shown);
</script>

<div class="card-lime relative h-[172px] overflow-hidden rounded-[26px] p-5">
        <!-- мягкие светлые блики поверх градиента -->
        <div
                class="pointer-events-none absolute -top-16 -right-10 size-44 rounded-full bg-white/30 blur-3xl"
        ></div>
        <div
                class="pointer-events-none absolute -bottom-24 right-2 size-40 rounded-full bg-white/20 blur-3xl"
        ></div>
        <div
                class="pointer-events-none absolute top-6 -left-8 size-32 rounded-full bg-white/25 blur-2xl"
        ></div>

        <div class="relative flex h-full flex-col justify-between">
                <div class="flex items-start justify-between gap-3">
                        <div>
                                <div class="flex items-baseline gap-2">
                                        <span
                                                class="font-display text-[46px] leading-none font-bold tracking-tight text-white tabular-nums drop-shadow-[0_2px_8px_rgba(52,108,22,0.35)]"
                                        >
                                                {shownValue}
                                        </span>
                                        <span
                                                class="font-display text-[18px] font-semibold text-white/95 drop-shadow-[0_1px_4px_rgba(52,108,22,0.3)]"
                                        >
                                                {display.word}
                                        </span>
                                </div>
                                {#if display.extra}
                                        <p class="mt-2 text-[12.5px] font-medium text-white/85">{display.extra}</p>
                                {/if}
                        </div>
                        <span
                                class="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/25 text-white shadow-sm"
                        >
                                <BoltBold class="size-[17px]" />
                        </span>
                </div>

                <div class="flex items-end justify-between gap-3">
                        <div>
                                <p class="text-[10.5px] font-semibold tracking-[0.14em] text-white/80 uppercase">
                                        Активно до
                                </p>
                                <p class="mt-0.5 text-[15.5px] font-semibold text-white">{until}</p>
                        </div>
                        <span
                                class="rounded-xl bg-white/30 px-3.5 py-2 font-display text-[12px] font-bold tracking-widest text-white shadow-sm backdrop-blur-sm"
                        >
                                {bundle.plan}
                        </span>
                </div>
        </div>
</div>
