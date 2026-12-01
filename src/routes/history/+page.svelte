<script lang="ts">
        import Header from '$lib/components/Header.svelte';
        import Placeholder from '$lib/components/Placeholder.svelte';
        import NotebookBold from '@solar-icons/svelte/bold/notebook';
</script>

<svelte:head>
        <title>LIME VPN — История</title>
</svelte:head>

<Header />

<Placeholder
        title="История операций"
        text="Список платежей, списаний и начислений появится здесь сразу после запуска тарифов и пополнения."
>
        {#snippet icon()}
                <NotebookBold class="size-7" />
        {/snippet}
</Placeholder>
