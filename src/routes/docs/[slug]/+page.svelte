<script lang="ts">
        import SubHeader from '$lib/components/SubHeader.svelte';
        import Placeholder from '$lib/components/Placeholder.svelte';
        import DocumentTextBold from '@solar-icons/svelte/bold/document-text';
        import { t } from '$lib/i18n';

        let { data } = $props();
</script>

<svelte:head>
        <title>{t('brand.name')} — {t(`docs.${data.slug}Title`)}</title>
</svelte:head>

<SubHeader title={t(`docs.${data.slug}Title`)} subtitle={t('docs.subtitle')} />

<Placeholder
        badge={t('docs.badge')}
        title={t('docs.title')}
        text={`${t(`docs.${data.slug}Description`)} ${t('docs.description')}`}
>
        {#snippet icon()}
                <DocumentTextBold class="size-7" />
        {/snippet}
</Placeholder>
