<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import CloseBold from '@solar-icons/svelte/bold/close';
	import BellBold from '@solar-icons/svelte/bold/bell';
	import { ui } from '$lib/stores/app.svelte';
	import { t } from '$lib/i18n';

	const updates = [
		{
			title: 'notifications.newLocation',
			text: 'notifications.locationAdded',
			time: 'notifications.today',
			color: 'bg-lime/12 text-lime',
		},
		{
			title: 'notifications.referral',
			text: 'notifications.referralText',
			time: 'notifications.yesterday',
			color: 'bg-sky-400/10 text-sky-300',
		},
		{
			title: 'notifications.appUpdate',
			text: 'notifications.appUpdateText',
			time: 'notifications.previousDate',
			color: 'bg-amber-300/10 text-amber-200',
		},
	];

	function close(): void {
		ui.notificationsOpen = false;
	}

	function markRead(): void {
		ui.unreadNotifications = 0;
		close();
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && ui.notificationsOpen) close();
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#if ui.notificationsOpen}
	<div class="fixed inset-0 z-[110] flex items-end justify-center bg-black/65 px-0 backdrop-blur-md sm:items-center sm:px-5">
		<button
			type="button"
			class="absolute inset-0 h-full w-full cursor-default"
			aria-label={t('notifications.close')}
			transition:fade={{ duration: 200 }}
			onclick={close}
		></button>
		<div
			class="relative z-10 max-h-[82dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[30px] border-t border-white/10 bg-[#151812] px-5 pt-5 pb-[max(env(safe-area-inset-bottom),24px)] shadow-2xl sm:rounded-[30px] sm:border"
			role="dialog"
			tabindex="-1"
			aria-modal="true"
			aria-labelledby="notifications-title"
			in:fly={{ y: 70, duration: 320, easing: quintOut }}
			out:fly={{ y: 50, duration: 220 }}
		>
			<div class="flex items-center justify-between gap-3">
				<div class="flex items-center gap-2.5">
					<span class="flex size-9 items-center justify-center rounded-xl bg-lime/10 text-lime">
						<BellBold class="size-[18px]" />
					</span>
					<h2 id="notifications-title" class="font-display text-[20px] font-bold text-white">
						{t('notifications.title')}
					</h2>
				</div>
				<button
					type="button"
					class="flex size-9 items-center justify-center rounded-full bg-white/[0.07] text-white/60"
					aria-label={t('common.close')}
					onclick={close}
				>
					<CloseBold class="size-[18px]" />
				</button>
			</div>

			<div class="mt-4 divide-y divide-white/[0.06]">
				{#each updates as update (update.title)}
					<article class="flex gap-3 py-4">
						<span class="mt-0.5 size-2 shrink-0 rounded-full bg-lime"></span>
						<div class="min-w-0 flex-1">
							<div class="flex items-start justify-between gap-2">
								<h3 class="text-[13px] font-semibold text-white">{t(update.title)}</h3>
								<span class="shrink-0 rounded-full px-2 py-1 text-[9px] font-semibold {update.color}">
									{t('notifications.new')}
								</span>
							</div>
							<p class="mt-1 text-[12px] leading-relaxed text-white/55">{t(update.text)}</p>
							<p class="mt-2 text-[10px] text-white/30">{t(update.time)}</p>
						</div>
					</article>
				{/each}
			</div>

			<button
				type="button"
				class="accent-btn tap mt-2 w-full rounded-2xl py-3.5 text-[13px] font-bold"
				onclick={markRead}
			>
				{t('notifications.markRead')}
			</button>
		</div>
	</div>
{/if}
