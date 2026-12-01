<script lang="ts">
        import AltArrowLeftBold from '@solar-icons/svelte/bold/alt-arrow-left';
        import { resolve } from '$app/paths';
        import { haptic } from '$lib/telegram';

        let { title, subtitle }: { title: string; subtitle?: string } = $props();
</script>

<header class="flex items-center gap-3 pt-1">
        <a
                href={resolve('/')}
                class="tap glass flex size-11 shrink-0 items-center justify-center rounded-full text-fog"
                aria-label="Назад на главную"
                onclick={() => haptic('light')}
        >
                <AltArrowLeftBold class="size-[19px]" />
        </a>
        <div class="min-w-0">
                <h1 class="truncate text-[17px] font-semibold tracking-tight">{title}</h1>
                {#if subtitle}
                        <p class="truncate text-[12.5px] text-dim">{subtitle}</p>
                {/if}
        </div>
</header>
