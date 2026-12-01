<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import CloseBold from '@solar-icons/svelte/bold/close';
	import { chargeBalance, showToast, ui } from '$lib/stores/app.svelte';
	import { haptic } from '$lib/telegram';
	import { formatBytes, formatNumber } from '$lib/utils/format';
	import { t } from '$lib/i18n';

	const packs = [
		{ gb: 5, price: 99 },
		{ gb: 10, price: 169 },
		{ gb: 20, price: 299 },
	];

	$effect(() => {
		if (!ui.trafficSheet) return;
		ui.sheetOpen = true;
		return () => {
			ui.sheetOpen = false;
		};
	});

	const totalLimit = $derived.by(() => {
		const detail = ui.trafficSheet;
		if (!detail?.part.limitBytes) return null;
		return detail.part.limitBytes + (detail.type === 'mobile' ? ui.extraTrafficGb * 1e9 : 0);
	});
	const remaining = $derived(
		totalLimit === null || !ui.trafficSheet
			? null
			: Math.max(0, totalLimit - ui.trafficSheet.part.usedBytes),
	);

	function close(): void {
		ui.trafficSheet = null;
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && ui.trafficSheet) close();
	}

	function buyPack(gb: number, price: number): void {
		if (!chargeBalance(price, `${t('traffic.buyPack')} ${gb} GB`)) {
			showToast(t('traffic.insufficient'), 'info');
			close();
			void goto(resolve('/topup'));
			return;
		}
		ui.extraTrafficGb += gb;
		haptic('success');
		showToast(t('traffic.packAdded', { gb }), 'check');
		close();
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#if ui.trafficSheet}
	<div class="fixed inset-0 z-[100] flex items-end justify-center bg-black/65 px-0 backdrop-blur-md sm:items-center sm:px-5">
		<button
			type="button"
			class="absolute inset-0 h-full w-full cursor-default"
			aria-label={t('common.close')}
			transition:fade={{ duration: 220 }}
			onclick={close}
		></button>

		<div
			class="relative z-10 w-full max-w-[430px] rounded-t-[30px] border-t border-white/10 bg-[#151812] px-5 pt-5 pb-[max(env(safe-area-inset-bottom),24px)] shadow-2xl sm:rounded-[30px] sm:border"
			role="dialog"
			tabindex="-1"
			aria-modal="true"
			aria-labelledby="traffic-detail-title"
			in:fly={{ y: 80, duration: 320, easing: quintOut }}
			out:fly={{ y: 60, duration: 220 }}
		>
			<div class="flex items-start justify-between gap-3">
				<div>
					<p class="text-[11px] font-semibold tracking-[0.14em] text-lime/70 uppercase">
						{t('traffic.usage')}
					</p>
					<h2 id="traffic-detail-title" class="mt-1 font-display text-[22px] font-bold text-white">
						{ui.trafficSheet.type === 'mobile'
							? `${t('traffic.mobile')} ${t('traffic.usage')}`
							: `${t('traffic.base')} ${t('traffic.usage')}`}
					</h2>
				</div>
				<button
					type="button"
					class="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-white/60"
					aria-label={t('common.close')}
					onclick={close}
				>
					<CloseBold class="size-[18px]" />
				</button>
			</div>

			<div class="mt-5 rounded-2xl border border-white/[0.07] bg-white/[0.035] p-4">
				<div class="flex items-end justify-between gap-3">
					<div>
						<p class="text-[11px] text-dim">{t('traffic.used')}</p>
						<p class="mt-1 font-display text-[24px] font-bold text-white">
							{formatBytes(ui.trafficSheet.part.usedBytes)}
						</p>
					</div>
					<div class="text-right">
						<p class="text-[11px] text-dim">{t('traffic.remaining')}</p>
						<p class="mt-1 text-[15px] font-semibold text-lime">
							{remaining === null ? t('traffic.unlimited') : formatBytes(remaining)}
						</p>
					</div>
				</div>
				<div class="mt-3 h-2 overflow-hidden rounded-full bg-white/[0.07]">
					<div
						class="h-full rounded-full bg-gradient-to-r from-lime/55 to-lime"
						style:width={totalLimit
							? `${Math.min(100, (ui.trafficSheet.part.usedBytes / totalLimit) * 100)}%`
							: '100%'}
					></div>
				</div>
				<p class="mt-2 text-[10px] text-faint">
					{t('traffic.limit')} {totalLimit ? formatBytes(totalLimit) : t('common.noLimit')} · {t('traffic.monthlyLimit')}
				</p>
			</div>

			{#if ui.trafficSheet.type === 'mobile'}
				<div class="mt-5">
					<div class="mb-3 flex items-baseline justify-between">
						<h3 class="text-[14px] font-semibold text-white">{t('traffic.buyPack')}</h3>
						<span class="text-[10px] text-dim">{t('traffic.balance')} {formatNumber(ui.balance)} ₽</span>
					</div>
					<div class="grid grid-cols-3 gap-2">
						{#each packs as pack (pack.gb)}
							<button
								type="button"
								class="rounded-2xl border border-lime/15 bg-lime/[0.055] px-2 py-3 text-center transition-colors hover:bg-lime/10"
								onclick={() => buyPack(pack.gb, pack.price)}
							>
								<span class="block font-display text-[16px] font-bold text-lime">
									{pack.gb} {ui.language === 'ru' ? 'ГБ' : 'GB'}
								</span>
								<span class="mt-1 block text-[11px] font-semibold text-white">
									{formatNumber(pack.price)} ₽
								</span>
							</button>
						{/each}
					</div>
				</div>
			{/if}
		</div>
	</div>
{/if}
