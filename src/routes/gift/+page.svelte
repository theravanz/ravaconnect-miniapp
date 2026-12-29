<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { claimGift } from '$lib/stores/session.svelte';
	import { haptic } from '$lib/telegram';
	import { t } from '$lib/i18n';

	let state = $state<'loading' | 'done' | 'error'>('loading');
	let error = $state('');

	onMount(async () => {
		const code = page.url.searchParams.get('code') ?? '';
		try {
			await claimGift(code);
			state = 'done';
			haptic('success');
		} catch (cause) {
			state = 'error';
			error = cause instanceof Error ? cause.message : 'Не удалось забрать подарок';
			haptic('error');
		}
	});
</script>

<svelte:head>
	<title>{t('brand.name')} — Подарок</title>
</svelte:head>

<section class="mt-8 rounded-[26px] border border-line bg-panel p-6 text-center">
	<div class="mx-auto flex size-14 items-center justify-center rounded-full bg-lime/10 text-2xl">🎁</div>
	{#if state === 'loading'}
		<h1 class="mt-4 font-display text-xl font-bold">Активируем подарок…</h1>
		<p class="mt-2 text-sm text-dim">Подождите немного</p>
	{:else if state === 'done'}
		<h1 class="mt-4 font-display text-xl font-bold">Подарок активирован</h1>
		<p class="mt-2 text-sm text-dim">Подписка добавлена к вашему аккаунту.</p>
		<a href={resolve('/')} class="accent-btn mt-6 inline-flex rounded-full px-6 py-3 text-sm font-bold">Открыть приложение</a>
	{:else}
		<h1 class="mt-4 font-display text-xl font-bold">Не получилось забрать подарок</h1>
		<p class="mt-2 text-sm text-dim">{error}</p>
	{/if}
</section>
