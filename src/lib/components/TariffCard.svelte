<script lang="ts">
	/**
	 * Карточка тарифа (переработанный дизайн).
	 */

	import SignalHighBold from '@solar-icons/svelte/bold/signal-high';
	import DevicesBold from '@solar-icons/svelte/bold/devices';
	import ServerSquareBold from '@solar-icons/svelte/bold/server-square';
	import AddBold from '@solar-icons/svelte/bold/add';
	import CheckCircleBold from '@solar-icons/svelte/bold/check-circle';
	import { pluralRu } from '$lib/utils/format';
	import { ui } from '$lib/stores/app.svelte';
	import { t } from '$lib/i18n';
	import { formatNumber } from '$lib/utils/format';
	import { planPricing, customRange, iconTransforms, type DurationMonths, type PlanInfo } from '$lib/tariffs';
	import { catalog } from '$lib/stores/catalog.svelte';

	let {
		plan,
		months,
		isCurrent = false,
		selected = false,
		custom = false,
		onselect,
		onbuy,
		onoperators,
	}: {
		plan: PlanInfo;
		months: DurationMonths;
		isCurrent?: boolean;
		selected?: boolean;
		custom?: boolean;
		onselect?: () => void;
		/** Только для CUSTOM: открыть конструктор. */
		onbuy?: () => void;
		onoperators?: () => void;
	} = $props();

	const pricing = $derived(
		planPricing(plan.monthly, plan.id, months, customRange(catalog.data.custom)),
	);
	const discountPct = $derived(Math.round(pricing.rate * 100));

	/* ── базовый трафик ── */
	const unlimited = $derived(!custom && plan.baseGb == null);
	const dataUnit = $derived(ui.language === 'ru' ? 'ГБ' : 'GB');
	const gbDisplay = $derived(custom ? '∞' : unlimited ? '∞' : `${plan.baseGb} ${dataUnit}`);

	/* ── серверы и устройства ── */
	const serversLabel = $derived(
		ui.language === 'ru'
			? pluralRu(plan.servers, ['сервер', 'сервера', 'серверов'])
			: t('tariffs.servers'),
	);
	const devicesLabel = $derived(
		ui.language === 'ru'
			? pluralRu(plan.devices, ['устройство', 'устройства', 'устройств'])
			: t('tariffs.devices'),
	);

	/* ── LTE ── */
	const hasLte = $derived(custom || plan.lteGb != null);
	const lteNumber = $derived(custom ? '200' : plan.lteGb == null ? '' : String(plan.lteGb));
	const lteDisplay = $derived(`${lteNumber} ${dataUnit}`);

	const providers = [
		{ name: 'Билайн', icon: '/lte/bee.webp' },
		{ name: 'Т2', icon: '/lte/t2.webp' },
		{ name: 'МегаФон', icon: '/lte/mg.webp' },
		{ name: 'МТС', icon: '/lte/mts.webp' },
	] as const;

	function activate(): void {
		if (custom) {
			onbuy?.();
			return;
		}
		onselect?.();
	}

	const currentIconTransform = $derived(iconTransforms[plan.id] ?? 'translate-x-2');

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			activate();
		}
	}
</script>

<article
	class="relative overflow-hidden rounded-[30px] border p-3.5 transition-all duration-300 sm:p-4 {selected ||
	custom
		? 'border-lime/60 bg-raised shadow-[0_0_0_1px_rgba(159,232,112,0.35),0_18px_44px_-24px_rgba(126,224,92,0.35)]'
		: 'border-line bg-panel'}"
	data-no-impulse
>
	<div
		class="cursor-pointer"
		role="button"
		tabindex="0"
		aria-pressed={selected}
		onclick={activate}
		onkeydown={onKeydown}
	>
		<!-- ───── 1. Шапка карточки (КОМПАКТНАЯ И АДАПТИВНАЯ) ───── -->
		<div class="flex flex-col gap-2 px-1">
			<div class="flex items-start justify-between gap-2">
				<div class="flex min-w-0 flex-1 flex-col">
					<div class="flex flex-wrap items-center gap-1.5">
						<h3 class="font-display text-[16px] font-bold tracking-[0.06em] text-fog uppercase sm:text-[18px]">
							{plan.id}
						</h3>
						{#if isCurrent}
							<span
								class="inline-flex items-center gap-1 rounded-full bg-lime/15 px-1.5 py-0.5 text-[9px] font-semibold text-lime-bright whitespace-nowrap sm:px-2 sm:text-[10px]"
							>
								<CheckCircleBold class="size-[10px]" />
								{t('tariffs.current')}
							</span>
						{/if}
					</div>

					<div class="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
						<div class="flex items-baseline gap-1">
							{#if custom}<span class="text-[12px] font-bold text-dim">{t('tariffs.customFrom')}</span>{/if}
							<span class="font-display text-[24px] leading-none font-bold tracking-tight text-lime whitespace-nowrap sm:text-[28px] md:text-[32px]">
								{plan.monthly} ₽
							</span>
						</div>
						<span class="text-[11px] font-medium text-dim whitespace-nowrap sm:text-[12px]">{t('tariffs.monthly')}</span>
					</div>
				</div>

				{#if !custom && months > 1 && discountPct > 0}
					<div class="shrink-0 pt-1">
						<span class="rounded-full bg-lime/12 px-2 py-1 text-[11px] font-bold text-lime-bright sm:px-2.5 sm:text-[12px]">
							−{discountPct}%
						</span>
					</div>
				{/if}
			</div>

			<div class="space-y-0.5">
				<p class="text-[11px] text-dim sm:text-[12px]">
					{#if custom}
						{t('tariffs.customMax')}
					{:else}
						{t('tariffs.totalFor', {
							amount: formatNumber(pricing.total),
							period: t(months === 1 ? 'tariffs.periodOne' : 'tariffs.periodMany', { count: months }),
						})}
					{/if}
				</p>
				{#if !custom && months > 1 && pricing.benefit > 0}
					<p class="text-[11px] font-semibold text-lime-bright sm:text-[12px]">
						{t('tariffs.savings', { amount: formatNumber(pricing.benefit) })}
					</p>
				{/if}
			</div>
		</div>

		<!-- ───── 2. Основная плашка ───── -->
		<div
			class="relative mt-3.5 flex min-h-[170px] items-stretch overflow-hidden rounded-[24px] border border-white/[0.07] bg-linear-to-br from-white/[0.08] via-white/[0.03] to-lime/[0.05] sm:min-h-[180px]"
		>
			<div class="relative z-10 flex flex-1 flex-col justify-center py-4 pl-4 pr-2 sm:py-5 sm:pl-5">
				<div class="flex flex-col">
					<div class="flex items-baseline gap-1.5">
						{#if custom}<span class="pb-[0.1em] text-[13px] font-bold text-dim sm:text-[14px]">{t('tariffs.customUpTo')}</span>{/if}
						<span
							class="gb-number font-display font-bold tracking-tight leading-none whitespace-nowrap"
							style="font-size: {gbDisplay === '∞' ? '56px' : '38px'}; --sm-size: {gbDisplay === '∞' ? '64px' : '42px'}"
						>
							{gbDisplay}
						</span>
					</div>
					<span class="mt-1 text-[11px] text-dim sm:text-[12px]">{t('tariffs.trafficMonthly')}</span>
				</div>

				<div class="my-3.5 h-px w-[60%] bg-white/10 sm:my-4"></div>

				<div class="space-y-1.5 sm:space-y-2">
					<div class="flex items-center gap-2">
						<ServerSquareBold class="size-[14px] text-lime sm:size-[16px]" />
						<span class="text-[13px] font-bold text-fog sm:text-[14px]">{plan.servers}</span>
						<span class="text-[11px] text-dim sm:text-[12px]">{serversLabel}</span>
					</div>
					<div class="flex items-center gap-2">
						<DevicesBold class="size-[14px] text-lime sm:size-[16px]" />
						{#if custom}<span class="text-[10px] font-bold text-dim uppercase">{t('tariffs.customUpTo')}</span>{/if}
						<span class="text-[13px] font-bold text-fog sm:text-[14px]">{plan.devices}</span>
						<span class="text-[11px] text-dim sm:text-[12px]">{devicesLabel}</span>
					</div>
				</div>
			</div>

			<div class="pointer-events-none absolute bottom-0 right-0 top-0 w-[60%] overflow-hidden py-3 sm:py-4">
				<div
					class="absolute inset-0 bg-radial from-lime/10 to-transparent opacity-30"
					aria-hidden="true"
				></div>
				<img
					src={plan.image}
					alt=""
					loading="lazy"
					class="h-full w-full object-contain object-right transition-transform duration-300 {currentIconTransform}"
				/>
			</div>
		</div>

		<!-- ───── 3. LTE-плашка ───── -->
		{#if hasLte}
			<div
				class="mt-3 flex items-center justify-between rounded-[20px] border border-lime/20 bg-lime/[0.06] px-4 py-3.5 sm:px-5 sm:py-4"
			>
				<div class="flex flex-col">
					<div class="flex items-baseline gap-1">
						{#if custom}<span class="text-[11px] font-bold text-dim uppercase">{t('tariffs.customUpTo')}</span>{/if}
						<span class="font-display text-[20px] font-bold leading-none text-lime whitespace-nowrap sm:text-[24px]">
							{lteDisplay}
						</span>
					</div>
					<span class="mt-0.5 text-[10px] text-dim uppercase tracking-wider sm:mt-1 sm:text-[11px]">{t('tariffs.lteTraffic')}</span>
				</div>

				<div class="flex items-center gap-2 sm:gap-3">
					<div class="providers-stack flex items-center">
						{#each providers as provider (provider.name)}
							<span
								class="provider-icon flex size-[30px] items-center justify-center overflow-hidden rounded-full ring-2 ring-[#11140e] transition-all duration-300 sm:size-[38px]"
							>
								<img
									src={provider.icon}
									alt={provider.name}
									loading="lazy"
									class="size-full object-cover"
								/>
							</span>
						{/each}
					</div>

					<button
						type="button"
						class="tap-sm z-10 flex size-[28px] items-center justify-center rounded-full bg-white/[0.08] text-lime ring-1 ring-white/10 sm:size-[36px]"
						onclick={(e) => {
							e.stopPropagation();
							onoperators?.();
						}}
					>
						<AddBold class="size-[14px] sm:size-[18px]" />
					</button>
				</div>
			</div>
		{:else}
			<div
				class="mt-3 flex items-center justify-between rounded-[20px] border border-white/[0.06] bg-white/[0.02] px-5 py-4 opacity-60"
			>
				<span class="text-[12px] font-medium text-dim sm:text-[13px]">{t('tariffs.lteNotIncluded')}</span>
				<SignalHighBold class="size-[16px] text-faint sm:size-[18px]" />
			</div>
		{/if}
	</div>

	{#if custom}
		<button
			type="button"
			class="accent-btn tap mt-4 flex w-full items-center justify-center gap-2 rounded-[20px] py-3.5 text-[14px] font-bold sm:py-4 sm:text-[15px]"
			onclick={() => onbuy?.()}
		>
			{t('tariffs.buildCustom')}
		</button>
	{/if}
</article>

<style>
	.gb-number {
		background: linear-gradient(180deg, #ffffff 0%, #e4fbcf 38%, #9fe870 100%);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}

	:global(html[data-theme='light']) .gb-number {
		background: linear-gradient(180deg, #1b3821 0%, #356b35 48%, #244f2b 100%);
		-webkit-background-clip: text;
		background-clip: text;
	}

	@media (min-width: 640px) {
		.gb-number {
			font-size: var(--sm-size) !important;
		}
	}

	.providers-stack .provider-icon {
		margin-right: -14px;
		position: relative;
		cursor: pointer;
		user-select: none;
	}

	@media (min-width: 640px) {
		.providers-stack .provider-icon {
			margin-right: -18px;
		}
	}

	.provider-icon:hover,
	.provider-icon:active {
		z-index: 50;
		transform: scale(1.4) translateY(-3px);
		margin-right: 6px;
		margin-left: 12px;
	}

	.provider-icon:hover + .provider-icon {
		margin-left: 10px;
	}
</style>
