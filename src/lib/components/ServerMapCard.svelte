<script lang="ts">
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
			labelOffset: number;
			point: { x: number; y: number };
		}[];
	} = $props();
	const mapDataUri = $derived(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(mapSvg)}`);
</script>

<section
	id="servers"
	class="rounded-[26px] border border-lime/[0.08] bg-[#18290b] p-4"
>
	<div class="flex items-center justify-between gap-3">
		<h2 class="font-display text-[20px] font-bold text-white">{t('server.title')}</h2>
		<span class="text-[11px] font-semibold text-lime">{servers.length} {t('server.locations')}</span>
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
				{server.name}
			</span>
		{/each}
	</div>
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
</style>
