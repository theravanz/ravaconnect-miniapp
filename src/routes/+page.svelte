<script lang="ts">
	import { t } from '$lib/i18n';
	import Header from '$lib/components/Header.svelte';
	import QuickActions from '$lib/components/QuickActions.svelte';
	import TrafficStats from '$lib/components/TrafficStats.svelte';
	import SubLink from '$lib/components/SubLink.svelte';
	import ConnectButton from '$lib/components/ConnectButton.svelte';
	import ActivityCard from '$lib/components/ActivityCard.svelte';

	let { data } = $props();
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
		<QuickActions bundle={data.bundle} />
	</div>
	<div class="animate-rise" style:animation-delay="110ms">
		<TrafficStats mobile={data.bundle.traffic.mobile} base={data.bundle.traffic.base} />
	</div>
	<div class="animate-rise" style:animation-delay="170ms">
		<SubLink url={data.bundle.subscriptionUrl} />
	</div>
	<div class="animate-rise" style:animation-delay="230ms">
		<ConnectButton url={data.bundle.subscriptionUrl} />
	</div>
	<div class="animate-rise" style:animation-delay="290ms">
		<ActivityCard history={data.bundle.history} />
	</div>
</div>
