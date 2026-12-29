<script lang="ts">
	import { t } from '$lib/i18n';
	import Header from '$lib/components/Header.svelte';
	import QuickActions from '$lib/components/QuickActions.svelte';
	import TrafficStats from '$lib/components/TrafficStats.svelte';
	import SubLink from '$lib/components/SubLink.svelte';
	import ConnectButton from '$lib/components/ConnectButton.svelte';
	import ActivityCard from '$lib/components/ActivityCard.svelte';
	import { session } from '$lib/stores/session.svelte';
	import type { SubscriptionBundle } from '$lib/types';

	let { data } = $props();

	/* SSR отдаёт пустое состояние; реальные данные приходят из /api/session. */
	const bundle = $derived((session.payload?.bundle ?? data.bundle) as SubscriptionBundle);
	const isExpired = $derived(
		!bundle.expiresAt ||
			Math.ceil((new Date(bundle.expiresAt).getTime() - Date.now()) / 86_400_000) <= 0,
	);
</script>

<svelte:head>
	<title>{t('brand.name')} — {t('nav.home')}</title>
	<meta
		name="description"
		content={t('profile.noConnectionText')}
	/>
</svelte:head>

<Header />

<div class="mt-5 space-y-4">
	<div class="animate-rise" style:animation-delay="40ms">
		<QuickActions {bundle} />
	</div>
	<div class="animate-rise" style:animation-delay="110ms">
		<TrafficStats mobile={bundle.traffic.mobile} base={bundle.traffic.base} blurred={isExpired} />
	</div>
	<div class="animate-rise" style:animation-delay="170ms">
		{#if bundle.subscriptionUrl}
			<SubLink url={bundle.subscriptionUrl} />
		{/if}
	</div>
	<div class="animate-rise" style:animation-delay="230ms">
		{#if bundle.subscriptionUrl}
			<ConnectButton url={bundle.subscriptionUrl} />
		{/if}
	</div>
	<div class="animate-rise" style:animation-delay="290ms">
		<ActivityCard history={bundle.history} />
	</div>
</div>
