<script lang="ts">
	import { fly } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import Pulse2Bold from '@solar-icons/svelte/bold/pulse-2';
	import { haptic } from '$lib/telegram';
	import { t } from '$lib/i18n';

	let {
		svg: mapSvg,
		width: mapWidth,
		height: mapHeight,
		servers,
	}: {
		svg: string;
		width: number;
		height: number;
		servers: {
			name: string;
			ping: number;
			labelOffset: number;
			point: { x: number; y: number };
		}[];
	} = $props();
	const mapDataUri = $derived(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(mapSvg)}`);

	let pingVisible = $state(false);
	let refreshCount = $state(0);

	function togglePing(): void {
		pingVisible = !pingVisible;
		haptic('light');
	}

	function refreshPing(): void {
		refreshCount++;
		haptic('medium');
	}
</script>

<section
	id="servers"
	class="rounded-[26px] border border-lime/[0.08] bg-[#18290b] p-4"
>
	<div class="flex items-center justify-between gap-3">
		<h2 class="font-display text-[20px] font-bold text-white">{t('server.title')}</h2>
		<span class="text-[11px] font-semibold text-lime">{t('server.allOnline')}</span>
	</div>

	<div
		class="server-map relative mt-3 overflow-hidden"
		style:aspect-ratio="{mapWidth} / {mapHeight}"
	>
		<img class="europe-dot-map" src={mapDataUri} alt="Europe map with RavaConnect servers" />

		{#each servers as server (server.name)}
			<span
				class="server-pin-glow absolute z-10 size-3 rounded-full bg-[#8ce646]/70"
				style:left="{(server.point.x / mapWidth) * 100}%"
				style:top="{(server.point.y / mapHeight) * 100}%"
				aria-hidden="true"
			></span>
			<span
				class="server-label absolute z-10 whitespace-nowrap text-[9px] font-medium text-white"
				style:left="{(server.point.x / mapWidth) * 100}%"
				style:top="{(server.point.y / mapHeight) * 100}%"
				style:transform="translate(7px, calc(-50% + {server.labelOffset}px))"
			>
				{server.name}{#if pingVisible}
					<span class="ml-1 text-lime">{server.ping + (refreshCount % 4) * 2} ms</span>
				{/if}
			</span>
			{#if pingVisible}
				<span
					class="server-pulse absolute z-0 rounded-full border border-lime/40"
					style:left="{(server.point.x / mapWidth) * 100}%"
					style:top="{(server.point.y / mapHeight) * 100}%"
					transition:fly={{ y: 5, duration: 360, easing: quintOut }}
					aria-hidden="true"
				></span>
			{/if}
		{/each}
	</div>

	{#if pingVisible}
		<div class="mt-3 grid grid-cols-2 gap-2" transition:fly={{ y: 10, duration: 280, easing: quintOut }}>
			<button
				type="button"
				class="tap rounded-full border border-white/10 bg-white/[0.05] py-3 text-[12px] font-semibold text-fog"
				onclick={togglePing}
			>
				{t('server.hidePing')}
			</button>
			<button
				type="button"
				class="accent-btn tap flex items-center justify-center gap-2 rounded-full py-3 text-[12px] font-bold"
				onclick={refreshPing}
			>
				<Pulse2Bold class="size-4" /> {t('common.refresh')}
			</button>
		</div>
		<p class="mt-2 text-center text-[10px] text-faint">
			{t('server.disclaimer')}
		</p>
	{:else}
		<button
			type="button"
			class="tap mt-3 w-full rounded-full bg-lime/10 py-3 text-[12px] font-semibold text-lime transition-colors hover:bg-lime/15"
			onclick={togglePing}
		>
			{t('server.checkPing')}
		</button>
	{/if}
</section>

<style>
	.server-map {
		background-color: #18290b;
	}

	.europe-dot-map {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.server-pin-glow {
		transform: translate(-50%, -50%);
		filter: drop-shadow(0 0 2px #8ce646) drop-shadow(0 0 5px rgb(140 230 70 / 55%));
	}

	.server-label {
		text-shadow: 0 1px 3px #10190b;
	}

	.server-pulse {
		width: 12%;
		height: 12%;
		transform: translate(-50%, -50%);
	}
</style>
