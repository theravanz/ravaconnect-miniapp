<script lang="ts">
        import SimCardBold from '@solar-icons/svelte/bold/sim-card';
        import PlanetBold from '@solar-icons/svelte/bold/planet';
        import { formatBytes } from '$lib/utils/format';
        import type { TrafficPart } from '$lib/types';

        let { mobile, base }: { mobile: TrafficPart; base: TrafficPart } = $props();

        let mounted = $state(false);

        $effect(() => {
                // включаем анимацию заполнения полос после монтирования
                requestAnimationFrame(() => (mounted = true));
        });

        function pct(part: TrafficPart): number {
                if (!part.limitBytes) return 100;
                return Math.min(100, Math.max(2, Math.round((part.usedBytes / part.limitBytes) * 100)));
        }
</script>

{#snippet tile(part: TrafficPart, title: string, Icon: typeof SimCardBold)}
        <div class="rounded-[24px] border border-line bg-panel p-4" data-no-impulse>
                <div class="flex items-center gap-2.5">
                        <span
                                class="flex size-8 shrink-0 items-center justify-center rounded-xl bg-lime/10 text-lime"
                        >
                                <Icon class="size-[17px]" />
                        </span>
                        <p class="text-[13px] font-medium text-dim">{title}</p>
                </div>
                <p class="mt-3.5 font-display text-[17px] font-semibold tracking-tight">
                        {formatBytes(part.usedBytes)}
                        <span class="font-sans text-[12px] font-normal text-faint">
                                из {part.limitBytes ? formatBytes(part.limitBytes) : 'безлимит'}
                        </span>
                </p>
                <div class="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                                class="h-full rounded-full bg-gradient-to-r from-lime/55 to-lime transition-[width] duration-[900ms] ease-ios"
                                style:width={mounted ? `${pct(part)}%` : '0%'}
                        ></div>
                </div>
        </div>
{/snippet}

<section class="grid grid-cols-2 gap-3" aria-label="Использованный трафик">
        {@render tile(mobile, 'Мобильный', SimCardBold)}
        {@render tile(base, 'Базовый', PlanetBold)}
</section>
