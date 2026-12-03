<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import DevicesBold from '@solar-icons/svelte/bold/devices';
	import AddBold from '@solar-icons/svelte/bold/add';
	import TrashBinTrashBold from '@solar-icons/svelte/bold/trash-bin-trash';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { showToast } from '$lib/stores/app.svelte';
	import { removeDevice, session } from '$lib/stores/session.svelte';
	import { haptic } from '$lib/telegram';
	import { catalog } from '$lib/stores/catalog.svelte';
	import { t } from '$lib/i18n';
	import { formatDayMonth } from '$lib/utils/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/* Реальные устройства из Remnawave; вне Telegram — пусто. */
	const devices = $derived(session.payload?.devices ?? []);
	const deviceLimit = $derived(
		session.payload?.panel.deviceLimit ??
			session.payload?.subscription.devices ??
			(data.bundle?.plan ? catalog.data.plans[data.bundle.plan]?.devices : 0) ?? 0,
	);

	function lastActiveLabel(value: string | null): string {
		if (!value) return '';
		const date = new Date(value);
		if (!Number.isFinite(date.getTime())) return '';
		return formatDayMonth(date.toISOString());
	}

	function deviceName(device: (typeof devices)[number]): string {
		return device.deviceModel || device.platform || t('devices.newPlatform');
	}

	function addDevice(): void {
		haptic('light');
		showToast('Откройте ссылку подключения на новом устройстве', 'info');
	}

	function buyDeviceSlot(): void {
		haptic('medium');
		void goto(resolve('/tariffs'));
	}
</script>

<svelte:head>
	<title>{t('brand.name')} — {t('nav.devices')}</title>
</svelte:head>

<PageTitle
	title={t('devices.title')}
	subtitle={t('devices.connected', { count: devices.length, limit: deviceLimit })}
/>

<section class="mt-5 space-y-3">
	{#if devices.length}
		{#each devices as device (device.hwid)}
			<article class="flex items-center gap-3 rounded-[22px] border border-line bg-panel p-4">
				<span
					class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-lime/10 text-lime"
				>
					<DevicesBold class="size-[21px]" />
				</span>
				<div class="min-w-0 flex-1">
					<h2 class="truncate text-[14px] font-semibold text-fog">{deviceName(device)}</h2>
					<p class="mt-1 text-[11px] text-dim">
						{[device.platform, device.osVersion, lastActiveLabel(device.lastActive)]
							.filter(Boolean)
							.join(' · ')}
					</p>
				</div>
				<button
					type="button"
					class="tap-sm flex size-10 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-dim transition-colors hover:bg-red-400/10 hover:text-red-300"
					aria-label={t('devices.deleteNamed', { name: deviceName(device) })}
					onclick={() => removeDevice(device.hwid)}
				>
					<TrashBinTrashBold class="size-[18px]" />
				</button>
			</article>
		{/each}
	{:else}
		<div class="rounded-[22px] border border-line bg-panel px-5 py-8 text-center">
			<DevicesBold class="mx-auto size-8 text-faint" />
			<p class="mt-3 text-[14px] font-semibold text-fog">{t('devices.empty')}</p>
			<p class="mt-1 text-[12px] text-dim">{t('devices.emptyHint')}</p>
		</div>
	{/if}
</section>

<div class="mt-4 grid grid-cols-2 gap-2">
	<button
		type="button"
		class="accent-btn tap flex items-center justify-center gap-1.5 rounded-2xl px-2 py-3.5 text-[11px] font-bold disabled:opacity-40"
		disabled={devices.length >= deviceLimit}
		onclick={addDevice}
	>
		<AddBold class="size-4" />
		{t('devices.add')}
	</button>
	<button
		type="button"
		class="tap flex items-center justify-center gap-1.5 rounded-2xl border border-line bg-panel px-2 py-3.5 text-[11px] font-semibold text-fog"
		onclick={buyDeviceSlot}
	>
		<DevicesBold class="size-4 text-lime" />
		{t('devices.moreSlots')}
	</button>
</div>

<a
	href={resolve('/')}
	class="tap glass mt-5 flex w-full items-center justify-center rounded-[18px] py-3.5 text-[13px] font-semibold text-fog"
>
	{t('common.home')}
</a>
