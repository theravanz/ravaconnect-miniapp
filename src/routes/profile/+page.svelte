<script lang="ts">
	import { resolve } from '$app/paths';
	import AltArrowRightBold from '@solar-icons/svelte/bold/alt-arrow-right';
	import BellBold from '@solar-icons/svelte/bold/bell';
	import ChatRoundDotsBold from '@solar-icons/svelte/bold/chat-round-dots';
	import CopyBold from '@solar-icons/svelte/bold/copy';
	import GiftBold from '@solar-icons/svelte/bold/gift';
	import GlobeBold from '@solar-icons/svelte/bold/globe';
	import MoonFogBold from '@solar-icons/svelte/bold/moon-fog';
	import SettingsMinimalisticBold from '@solar-icons/svelte/bold/settings-minimalistic';
	import Wallet2Bold from '@solar-icons/svelte/bold/wallet-2';
	import ProfileExtras from '$lib/components/ProfileExtras.svelte';
	import ServerMapCard from '$lib/components/ServerMapCard.svelte';
	import { showToast, toggleMenu, ui } from '$lib/stores/app.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { getIdentity, haptic } from '$lib/telegram';
	import { formatFullDate, formatNumber } from '$lib/utils/format';
	import { t } from '$lib/i18n';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const identity = $derived(
		session.payload
			? {
					displayName: session.payload.user.displayName,
					username: session.payload.user.username ?? `id${session.payload.user.telegramId}`,
					telegramId: session.payload.user.telegramId,
					photoUrl: session.payload.user.photoUrl,
					source: 'telegram' as const,
				}
			: (getIdentity() ?? {
					displayName: '',
					username: '',
					telegramId: '',
					photoUrl: null,
					source: 'telegram' as const,
				}),
	);
	const bundle = $derived(session.payload?.bundle ?? data.bundle);
	const initials = $derived(
		(identity.displayName || 'RC')
			.trim()
			.split(/\s+/)
			.map((part) => part[0])
			.slice(0, 2)
			.join('')
			.toUpperCase(),
	);

	const settingsLinks = [
		{ id: 'gifts', titleKey: 'profile.gifts', subtitleKey: 'profile.giftsHint', icon: GiftBold },
		{ id: 'support', titleKey: 'profile.support', subtitleKey: '', icon: ChatRoundDotsBold },
		{
			id: 'more',
			titleKey: 'profile.other',
			subtitleKey: 'profile.otherHint',
			icon: SettingsMinimalisticBold,
		},
	];

	async function copyTelegramId(): Promise<void> {
		try {
			await navigator.clipboard.writeText(identity.telegramId);
			haptic('success');
			showToast(t('profile.idCopied'), 'link');
		} catch (error) {
			console.error('[profile] не удалось скопировать Telegram ID:', error);
			showToast(t('profile.copyFailed'), 'info');
		}
	}

	function activateSetting(id: string): void {
		haptic('light');
		switch (id) {
			case 'gifts':
				showToast(t('profile.giftUnavailable'), 'info');
				break;
			case 'support':
				showToast(t('profile.supportUnavailable'), 'info');
				break;
			case 'more':
				toggleMenu();
				break;
		}
	}

	const languages = [
		{ value: 'ru', label: 'RU' },
		{ value: 'en', label: 'EN' },
		{ value: 'de', label: 'DE' },
	] as const;
	const themes = [
		{ value: 'system', key: 'profile.theme.system' },
		{ value: 'dark', key: 'profile.theme.dark' },
		{ value: 'light', key: 'profile.theme.light' },
	] as const;
</script>

<svelte:head>
	<title>{t('brand.name')} — {t('nav.profile')}</title>
</svelte:head>

<section class="flex items-center gap-4 pt-2">
	{#if identity.photoUrl}
		<img
			src={identity.photoUrl}
			alt={t('profile.avatarAlt')}
			class="size-[78px] shrink-0 rounded-[26px] object-cover ring-1 ring-lime/25"
		/>
	{:else}
		<div
			class="flex size-[78px] shrink-0 items-center justify-center rounded-[26px] bg-gradient-to-br from-lime/35 via-lime/15 to-lime/5 ring-1 ring-lime/25"
		>
			<span class="font-display text-[22px] font-bold text-lime">{initials}</span>
		</div>
	{/if}

	<div class="min-w-0 flex-1">
		<h1 class="truncate font-display text-[19px] font-bold tracking-tight text-white">
			{identity.displayName || t('profile.displayName')}
		</h1>
		<p class="mt-1 truncate text-[12px] text-dim">@{identity.username}</p>
		<button
			type="button"
			class="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2 py-1 text-[10px] font-medium text-faint"
			aria-label="{t('profile.copyId')} {identity.telegramId}"
			onclick={copyTelegramId}
		>
			ID {identity.telegramId}<CopyBold class="size-3" />
		</button>
	</div>
</section>

{#if bundle.plan}
	<section class="mt-5 flex items-center justify-between gap-3 rounded-[22px] border border-lime/20 bg-lime/[0.06] p-4">
		<div>
			<p class="text-[10px] font-semibold tracking-[0.12em] text-lime/70 uppercase">{t('profile.activePlan')}</p>
			<p class="mt-1 font-display text-[18px] font-bold text-white">{bundle.plan}</p>
			<p class="mt-1 text-[11px] text-dim">{t('profile.activeUntil')} {formatFullDate(bundle.expiresAt)}</p>
		</div>
		<a
			href={resolve('/tariffs')}
			class="flex shrink-0 items-center gap-1 rounded-full bg-lime px-3 py-2 text-[11px] font-bold text-night"
		>
			{t('nav.tariffs')} <AltArrowRightBold class="size-4" />
		</a>
	</section>
{:else}
	<section class="mt-5 rounded-[22px] border border-line bg-panel p-4">
		<h2 class="font-display text-[16px] font-bold text-white">{t('profile.noConnection')}</h2>
		<p class="mt-2 text-[12px] leading-relaxed text-dim">
			{t('profile.noConnectionText')}
		</p>
		<a
			href={resolve('/tariffs')}
			class="accent-btn tap mt-4 flex w-full items-center justify-center rounded-2xl py-3 text-[13px] font-bold"
		>
			{t('profile.choosePlan')}
		</a>
	</section>
{/if}

<div class="mt-5 space-y-4">
	<a
		href={resolve('/topup')}
		class="tap flex items-center justify-between rounded-[22px] border border-line bg-panel p-4"
	>
		<span class="flex items-center gap-3">
			<span class="flex size-10 items-center justify-center rounded-2xl bg-lime/10 text-lime">
				<Wallet2Bold class="size-[20px]" />
			</span>
			<span>
				<span class="block text-[11px] text-dim">{t('wallet.balance')}</span>
				<span class="mt-0.5 block font-display text-[20px] font-bold text-white">
					{formatNumber(session.payload?.user.walletBalance ?? 0)} ₽
				</span>
			</span>
		</span>
		<span class="flex items-center gap-1 text-[12px] font-semibold text-lime">
			{t('wallet.topup')}
			<AltArrowRightBold class="size-4" />
		</span>
	</a>

	<ServerMapCard {...data.serverMap} />
	<ProfileExtras />

	<section class="overflow-hidden rounded-[26px] border border-line bg-panel">
		<div class="flex items-center gap-3 px-4 py-4">
			<span class="flex size-9 items-center justify-center rounded-xl bg-white/[0.05] text-dim">
				<GlobeBold class="size-[18px]" />
			</span>
			<span class="flex-1 text-[13px] font-medium text-fog">{t('profile.language')}</span>
			<div class="flex rounded-xl bg-white/[0.045] p-1" role="group" aria-label={t('profile.languageAria')}>
			{#each languages as language (language.value)}
					<button
						type="button"
					class="rounded-lg px-2.5 py-1.5 text-[10px] font-bold {ui.language === language.value
							? 'bg-white text-[#151812]'
							: 'text-faint'}"
					aria-pressed={ui.language === language.value}
					onclick={() => (ui.language = language.value)}
					>
					{language.label}
					</button>
				{/each}
			</div>
		</div>

		<div class="flex items-center gap-3 border-t border-line px-4 py-4">
			<span class="flex size-9 items-center justify-center rounded-xl bg-white/[0.05] text-dim">
				<MoonFogBold class="size-[18px]" />
			</span>
			<span class="flex-1 text-[13px] font-medium text-fog">{t('profile.theme')}</span>
			<div class="flex rounded-xl bg-white/[0.045] p-1" role="group" aria-label={t('profile.themeAria')}>
				{#each themes as theme (theme.value)}
					<button
						type="button"
						class="rounded-lg px-2 py-1.5 text-[9px] font-bold {ui.theme === theme.value
							? 'bg-white text-[#151812]'
							: 'text-faint'}"
						aria-pressed={ui.theme === theme.value}
						onclick={() => (ui.theme = theme.value)}
					>
						{t(theme.key)}
					</button>
				{/each}
			</div>
		</div>

		<div class="flex items-center gap-3 border-t border-line px-4 py-4">
			<span class="flex size-9 items-center justify-center rounded-xl bg-white/[0.05] text-dim">
				<BellBold class="size-[18px]" />
			</span>
			<span class="min-w-0 flex-1">
				<span class="block text-[13px] font-medium text-fog">{t('profile.newsletters')}</span>
				<span class="mt-1 block text-[10px] leading-relaxed text-faint">
					{t('profile.newslettersHint')}
				</span>
			</span>
			<button
				type="button"
				role="switch"
				aria-label={t('profile.newslettersAria')}
				aria-checked={ui.notificationsEnabled}
				class="relative h-7 w-12 shrink-0 overflow-hidden rounded-full transition-colors {ui.notificationsEnabled
					? 'bg-lime'
					: 'bg-white/15'}"
				onclick={() => (ui.notificationsEnabled = !ui.notificationsEnabled)}
			>
				<span
					class="absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform {ui.notificationsEnabled
						? 'translate-x-5'
						: 'translate-x-0'}"
				></span>
			</button>
		</div>

		{#each settingsLinks as setting (setting.id)}
			{@const Icon = setting.icon}
			<button
				type="button"
				class="flex w-full items-center gap-3 border-t border-line px-4 py-4 text-left transition-colors hover:bg-white/[0.025]"
				onclick={() => activateSetting(setting.id)}
			>
				<span class="flex size-9 items-center justify-center rounded-xl bg-white/[0.05] text-dim">
					<Icon class="size-[18px]" />
				</span>
				<span class="min-w-0 flex-1">
					<span class="block text-[13px] font-medium text-fog">{t(setting.titleKey)}</span>
					{#if setting.subtitleKey}
						<span class="mt-1 block text-[10px] text-faint">{t(setting.subtitleKey)}</span>
					{/if}
				</span>
				<AltArrowRightBold class="size-4 text-faint" />
			</button>
		{/each}
	</section>
</div>
