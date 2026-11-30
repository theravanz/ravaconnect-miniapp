<script lang="ts">
	import Header from '$lib/components/Header.svelte';
	import Placeholder from '$lib/components/Placeholder.svelte';
	import Receipt from '~icons/ph/receipt';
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
		<Receipt class="size-7" />
	{/snippet}
</Placeholder>
