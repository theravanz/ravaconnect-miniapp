<script lang="ts">
	import ShieldCheckBold from '@solar-icons/svelte/bold/shield-check';
	import QuestionCircleBold from '@solar-icons/svelte/bold/question-circle';
	import GiftBold from '@solar-icons/svelte/bold/gift';
	import UsersGroupTwoRoundedBold from '@solar-icons/svelte/bold/users-group-two-rounded';
	import AltArrowRightBold from '@solar-icons/svelte/bold/alt-arrow-right';
	import { haptic } from '$lib/telegram';
	import { showToast } from '$lib/stores/app.svelte';
	import { t } from '$lib/i18n';

	let { telegramId }: { telegramId: string } = $props();

	const dots = Array.from({ length: 144 }, (_, index) => index);

	function dotOpacity(index: number): number {
		const level = (index * 17 + Math.floor(index / 24) * 11) % 10;
		if (level < 3) return 0.82;
		if (level < 6) return 0.54;
		return 0.3;
	}

	async function inviteFriend(): Promise<void> {
		const link = `https://t.me/limevpn_bot?start=ref_${telegramId}`;
		try {
			await navigator.clipboard.writeText(link);
			haptic('success');
			showToast(t('profile.referralCopied'), 'link');
		} catch (error) {
			console.error('[profile] не удалось скопировать ссылку приглашения:', error);
			showToast(t('profile.referralCopyFailed'), 'info');
		}
	}
</script>

<section class="ad-trackers-card rounded-[26px] border border-line bg-[#131911] p-4">
	<div class="flex items-center justify-between gap-3">
		<div class="flex items-center gap-2.5">
			<span class="flex size-9 items-center justify-center rounded-xl bg-lime/10 text-lime">
				<ShieldCheckBold class="size-[19px]" />
			</span>
			<h2 class="ad-trackers-heading text-[14px] font-semibold text-white">{t('profile.adTrackers')}</h2>
		</div>
		<span class="text-[10px] text-white/40">{t('profile.perDay')}</span>
	</div>

	<div class="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
		<span class="ad-trackers-value font-display text-[30px] leading-none font-bold tracking-tight text-white">11 780</span>
		<span class="text-[12px] text-white/55">{t('profile.blockedRequests')}</span>
	</div>

	<div class="mt-4 grid grid-cols-[repeat(24,minmax(0,1fr))] gap-[3px]" aria-label={t('profile.activity24h')}>
		{#each dots as dot (dot)}
			<span
				class="aspect-square rounded-full bg-lime"
				style:opacity={dotOpacity(dot)}
				aria-hidden="true"
			></span>
		{/each}
	</div>
	<div class="mt-2 flex justify-between text-[9px] text-white/35">
		<span>{t('profile.dayAgo')}</span>
		<span>{t('profile.now')}</span>
	</div>
	<p class="mt-3 text-[10px] leading-relaxed text-lime/55">
		{t('profile.globalStats')}
	</p>
</section>

<section class="mt-4 rounded-[26px] bg-lime p-4 text-[#10170d]">
	<div class="flex items-center justify-between gap-3">
		<div class="flex items-center gap-2">
			<UsersGroupTwoRoundedBold class="size-[21px]" />
			<h2 class="font-display text-[16px] font-bold">{t('profile.vpnForFriends')}</h2>
			<button
				type="button"
				class="flex size-6 items-center justify-center rounded-full bg-black/10"
				aria-label={t('profile.referralInfo')}
				onclick={() => showToast(t('profile.referralInfoText'), 'info')}
			>
				<QuestionCircleBold class="size-4" />
			</button>
		</div>
		<span class="rounded-full bg-black/10 px-2.5 py-1 text-[10px] font-bold">{t('profile.referralBonusDays')}</span>
	</div>

	<div class="mt-4 grid grid-cols-2 gap-2">
		<div class="rounded-2xl bg-black/[0.08] px-3 py-3">
			<p class="font-sans text-[23px] leading-none font-semibold">0</p>
			<p class="mt-1.5 text-[10px] font-medium text-black/60">{t('profile.noFriends')}</p>
		</div>
		<div class="rounded-2xl bg-black/[0.08] px-3 py-3">
			<p class="font-sans text-[23px] leading-none font-semibold">0</p>
			<p class="mt-1.5 text-[10px] font-medium text-black/60">{t('profile.daysEarned')}</p>
		</div>
	</div>

	<button
		type="button"
		class="referral-invite-button mt-3 flex w-full items-center justify-between rounded-full bg-[#18251a] px-4 py-3 text-[12px] font-semibold text-white"
		onclick={inviteFriend}
	>
		{t('profile.inviteFriend')}
		<span class="flex size-7 items-center justify-center rounded-full bg-lime text-[#18251a]">
			<AltArrowRightBold class="size-4 -rotate-45" />
		</span>
	</button>
</section>

<button
	type="button"
	class="gift-friend-card mt-4 flex w-full items-center gap-3 rounded-[22px] bg-gradient-to-r from-[#80580b] via-[#536b1c] to-[#276945] px-4 py-4 text-left text-white transition-transform active:scale-[0.99]"
	onclick={() => {
		haptic('light');
		showToast(t('profile.giftUnavailable'), 'info');
	}}
>
	<span class="flex size-11 shrink-0 items-center justify-center rounded-full bg-black/25 text-[#f1ce5a]">
		<GiftBold class="size-[21px]" />
	</span>
	<span class="min-w-0 flex-1">
		<span class="block text-[14px] font-bold">{t('profile.giftFriend')}</span>
		<span class="mt-1 block max-w-[240px] text-[10px] leading-relaxed text-white/75">
			{t('profile.giftDescription')}
		</span>
	</span>
	<AltArrowRightBold class="size-5 shrink-0" />
</button>
