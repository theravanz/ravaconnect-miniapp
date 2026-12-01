<script lang="ts">
        import PageTitle from '$lib/components/PageTitle.svelte';
        import Placeholder from '$lib/components/Placeholder.svelte';
        import DevicesBold from '@solar-icons/svelte/bold/devices';
</script>

<svelte:head>
        <title>LIME VPN — Устройства</title>
</svelte:head>

<PageTitle title="Устройства" subtitle="Управление подключёнными устройствами" />

<Placeholder
        title="Устройства появятся здесь"
        text="Список подключённых устройств, лимиты по тарифу и удаление лишних устройств появятся вместе с запуском тарифов."
>
        {#snippet icon()}
                <DevicesBold class="size-7" />
        {/snippet}
</Placeholder>
