<script lang="ts">
	import SubHeader from '$lib/components/SubHeader.svelte';
	import Placeholder from '$lib/components/Placeholder.svelte';
	import DocumentTextBold from '@solar-icons/svelte/bold/document-text';
	import { t } from '$lib/i18n';

	let { data } = $props();
</script>

<svelte:head>
	<title>{t('brand.name')} — {data.doc.title}</title>
</svelte:head>

<SubHeader title={data.doc.title} subtitle={data.doc.description} />

{#if data.blocks.length}
	<article class="legal-doc mt-4 space-y-3 text-[13.5px] leading-relaxed text-fog">
		{#each data.blocks as block}
			{#if block.type === 'h1'}
				<h1 class="mt-4 font-display text-[20px] font-bold text-white">{@html block.html}</h1>
			{:else if block.type === 'h2'}
				<h2 class="mt-5 text-[15px] font-semibold text-white">{@html block.html}</h2>
			{:else if block.type === 'h3'}
				<h3 class="mt-4 text-[14px] font-semibold text-white">{@html block.html}</h3>
			{:else if block.type === 'ul'}
				<ul class="ml-4 list-disc space-y-1.5 text-dim">
					{#each block.items as item}
						<li>{@html item}</li>
					{/each}
				</ul>
			{:else if block.type === 'table'}
				<div class="overflow-x-auto rounded-2xl border border-line">
					<table class="w-full text-left text-[12px]">
						<thead class="bg-white/[0.04] text-white">
							<tr>
								{#each block.head as cell}
									<th class="px-3 py-2 font-semibold">{@html cell}</th>
								{/each}
							</tr>
						</thead>
						<tbody class="text-dim">
							{#each block.rows as row}
								<tr class="border-t border-line">
									{#each row as cell}
										<td class="px-3 py-2">{@html cell}</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="text-dim">{@html block.html}</p>
			{/if}
		{/each}
	</article>
{:else}
	<Placeholder
		badge={t('docs.badge')}
		title={t('docs.title')}
		text={`${t(`docs.${data.slug}Description`)} ${t('docs.description')}`}
	>
		{#snippet icon()}
			<DocumentTextBold class="size-7" />
		{/snippet}
	</Placeholder>
{/if}
