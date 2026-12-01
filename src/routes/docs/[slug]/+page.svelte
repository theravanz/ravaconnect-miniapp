<script lang="ts">
        import SubHeader from '$lib/components/SubHeader.svelte';
        import Placeholder from '$lib/components/Placeholder.svelte';
        import DocumentTextBold from '@solar-icons/svelte/bold/document-text';

        let { data } = $props();
</script>

<svelte:head>
        <title>LIME VPN — {data.doc.title}</title>
</svelte:head>

<SubHeader title={data.doc.title} subtitle="Официальная документация" />

<Placeholder
        badge="заглушка"
        title="Документация появится позже"
        text={data.doc.description +
                ' Полная официальная версия документа будет опубликована в этом разделе.'}
>
        {#snippet icon()}
                <DocumentTextBold class="size-7" />
        {/snippet}
</Placeholder>
