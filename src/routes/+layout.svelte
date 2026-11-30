<script lang="ts">
	import '../app.css';
	import '@fontsource-variable/inter';
	import '@fontsource-variable/unbounded';
	import { page } from '$app/state';
	import { fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import BottomBar from '$lib/components/BottomBar.svelte';
	import MenuOverlay from '$lib/components/MenuOverlay.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { initTelegram } from '$lib/telegram';
	import { ui } from '$lib/stores/app.svelte';

	let { children } = $props();

	$effect(() => {
		initTelegram();
	});

	/* блокируем прокрутку фона, пока открыто меню */
	$effect(() => {
		document.body.style.overflow = ui.menuOpen ? 'hidden' : '';
		return () => {
			document.body.style.overflow = '';
		};
	});

	const tabsVisible = $derived(
		['/', '/history', '/plans', '/profile'].some((p) => page.url.pathname === p),
	);
</script>

<div class="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-4">
	{#key page.url.pathname}
		<main class="flex-1 pt-3 pb-36" in:fly={{ y: 12, duration: 280, easing: cubicOut, delay: 30 }}>
			{@render children()}
		</main>
	{/key}

	{#if tabsVisible}
		<BottomBar />
	{/if}

	<MenuOverlay />
	<Toast />
</div>
