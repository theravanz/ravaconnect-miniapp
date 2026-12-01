<script lang="ts">
        /** Крупный заголовок вкладки (Тарифы, Устройства) без кнопки «назад». */
        let { title, subtitle }: { title: string; subtitle?: string } = $props();
</script>

<header class="pt-2">
        <h1 class="font-display text-[25px] font-bold tracking-tight">{title}</h1>
        {#if subtitle}
                <p class="mt-1.5 text-[12.5px] text-dim">{subtitle}</p>
        {/if}
</header>
