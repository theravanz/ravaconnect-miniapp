<script lang="ts">
	import QuestionCircleBold from '@solar-icons/svelte/bold/question-circle';
	import GiftBold from '@solar-icons/svelte/bold/gift';
	import UsersGroupTwoRoundedBold from '@solar-icons/svelte/bold/users-group-two-rounded';
	import AltArrowRightBold from '@solar-icons/svelte/bold/alt-arrow-right';
	import { haptic } from '$lib/telegram';
	import { showToast } from '$lib/stores/app.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { formatNumber } from '$lib/utils/format';
	import { t } from '$lib/i18n';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';

	const user = $derived(session.payload?.user ?? null);
	const invitedCount = $derived(user?.invitedCount ?? 0);
	const referralBalance = $derived(user?.referralBalance ?? 0);

	async function inviteFriend(): Promise<void> {
		const link = user?.referralLink;
		if (!link) {
			showToast(t('profile.referralUnavailable'), 'info');
			return;
		}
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
	</div>

	<div class="mt-4 grid grid-cols-2 gap-2">
		<div class="rounded-2xl bg-black/[0.08] px-3 py-3">
			<p class="font-sans text-[23px] leading-none font-semibold">{invitedCount}</p>
			<p class="mt-1.5 text-[10px] font-medium text-black/60">{t('profile.invitedFriends')}</p>
		</div>
		<div class="rounded-2xl bg-black/[0.08] px-3 py-3">
			<p class="font-sans text-[23px] leading-none font-semibold">
				{formatNumber(referralBalance)} ₽
			</p>
			<p class="mt-1.5 text-[10px] font-medium text-black/60">{t('profile.referralBalance')}</p>
		</div>
	</div>

	<button
		type="button"
		class="referral-invite-button mt-3 flex w-full items-center justify-between rounded-full bg-[#18251a] px-4 py-3 text-[12px] font-semibold text-white disabled:opacity-60"
		disabled={!user?.referralLink}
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
			void goto(`${resolve('/tariffs')}?gift=1`);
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
