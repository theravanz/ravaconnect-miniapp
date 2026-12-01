<script lang="ts">
        import SubHeader from '$lib/components/SubHeader.svelte';
        import Placeholder from '$lib/components/Placeholder.svelte';
        import Wallet2Bold from '@solar-icons/svelte/bold/wallet-2';
</script>

<svelte:head>
        <title>LIME VPN — Пополнение</title>
</svelte:head>

<SubHeader title="Пополнение" subtitle="Баланс для продления подписки" />

<Placeholder
        title="Пополнение баланса"
        text="Приём оплат (карта, СБП, Telegram Stars) стартует вместе с тарифами. Баланс можно будет тратить на продление и смену плана."
>
        {#snippet icon()}
                <Wallet2Bold class="size-7" />
        {/snippet}
</Placeholder>
