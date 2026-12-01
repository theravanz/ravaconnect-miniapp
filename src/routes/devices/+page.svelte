<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import DevicesBold from '@solar-icons/svelte/bold/devices';
	import AddBold from '@solar-icons/svelte/bold/add';
	import TrashBinTrashBold from '@solar-icons/svelte/bold/trash-bin-trash';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { chargeBalance, showToast, ui } from '$lib/stores/app.svelte';
	import { haptic } from '$lib/telegram';
	import { PLANS } from '$lib/tariffs';
	import { t } from '$lib/i18n';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const devicePrice = 149;
	const deviceLimit = $derived(
		(data.bundle.plan ? PLANS[data.bundle.plan].devices : 0) + ui.extraDeviceSlots,
	);

	function lastActiveLabel(value: string): string {
		if (value === 'now') return t('devices.now');
		if (value === 'yesterday') return t('devices.yesterday');
		if (value.startsWith('today-')) return t('devices.todayAt', { time: value.slice(6) });
		return value;
	}

	function addDevice(): void {
		if (ui.devices.length >= deviceLimit) return;
		ui.devices = [
			...ui.devices,
			{
				id: `device-${Date.now()}`,
				name: t('devices.newName'),
				platform: t('devices.newPlatform'),
				lastActive: 'now',
			},
		];
		haptic('success');
		showToast(t('devices.added'), 'check');
	}

	function buyDeviceSlot(): void {
		if (!chargeBalance(devicePrice, t('devices.slotAdded'))) {
			showToast(t('traffic.insufficient'), 'info');
			void goto(resolve('/topup'));
			return;
		}
		ui.extraDeviceSlots++;
		haptic('success');
		showToast(t('devices.slotAdded'), 'check');
	}
</script>

<svelte:head>
	<title>{t('brand.name')} — {t('nav.devices')}</title>
</svelte:head>

<PageTitle
	title={t('devices.title')}
	subtitle={t('devices.connected', { count: ui.devices.length, limit: deviceLimit })}
/>

<section class="mt-5 space-y-3">
	{#if ui.devices.length}
		{#each ui.devices as device (device.id)}
			<article class="flex items-center gap-3 rounded-[22px] border border-line bg-panel p-4">
				<span class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-lime/10 text-lime">
					<DevicesBold class="size-[21px]" />
				</span>
				<div class="min-w-0 flex-1">
					<h2 class="truncate text-[14px] font-semibold text-fog">{device.name}</h2>
					<p class="mt-1 text-[11px] text-dim">{device.platform} · {lastActiveLabel(device.lastActive)}</p>
				</div>
				<button
					type="button"
					class="tap-sm flex size-10 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-dim transition-colors hover:bg-red-400/10 hover:text-red-300"
					aria-label={t('devices.deleteNamed', { name: device.name })}
					onclick={() => {
						ui.devices = ui.devices.filter((item) => item.id !== device.id);
						haptic('warning');
						showToast(t('devices.removed'), 'info');
					}}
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
		disabled={ui.devices.length >= deviceLimit}
		onclick={addDevice}
	>
		<AddBold class="size-4" /> {t('devices.add')}
	</button>
	<button
		type="button"
		class="tap flex items-center justify-center gap-1.5 rounded-2xl border border-line bg-panel px-2 py-3.5 text-[11px] font-semibold text-fog"
		onclick={buyDeviceSlot}
	>
		<DevicesBold class="size-4 text-lime" /> {t('devices.slot', { price: devicePrice })}
	</button>
</div>

<a
	href={resolve('/')}
	class="tap glass mt-5 flex w-full items-center justify-center rounded-[18px] py-3.5 text-[13px] font-semibold text-fog"
>
	{t('common.home')}
</a>
