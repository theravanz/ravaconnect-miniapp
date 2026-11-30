<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import House from '~icons/ph/house';
	import HouseFill from '~icons/ph/house-fill';
	import ClockCounterClockwise from '~icons/ph/clock-counter-clockwise';
	import ClockCounterClockwiseFill from '~icons/ph/clock-counter-clockwise-fill';
	import Crown from '~icons/ph/crown';
	import CrownFill from '~icons/ph/crown-fill';
	import User from '~icons/ph/user';
	import UserFill from '~icons/ph/user-fill';
	import { haptic } from '$lib/telegram';

	type TabRoute = '/' | '/history' | '/plans' | '/profile';

	const tabs: {
		href: TabRoute;
		label: string;
		icon: typeof House;
		active: typeof HouseFill;
	}[] = [
		{ href: '/', label: 'Главная', icon: House, active: HouseFill },
		{
			href: '/history',
			label: 'История',
			icon: ClockCounterClockwise,
			active: ClockCounterClockwiseFill,
		},
		{ href: '/plans', label: 'Тарифы', icon: Crown, active: CrownFill },
		{ href: '/profile', label: 'Профиль', icon: User, active: UserFill },
	];

	function isActive(href: string): boolean {
		return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	}
</script>

<nav
	class="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(env(safe-area-inset-bottom),12px)]"
	aria-label="Основная навигация"
>
	<div
		class="pointer-events-auto w-full max-w-[398px] rounded-[26px] border border-line bg-panel/85 shadow-[0_14px_44px_rgba(0,0,0,0.6)] backdrop-blur-2xl"
	>
		<div class="flex items-stretch px-1.5 py-1.5">
			{#each tabs as tab (tab.href)}
				{@const Icon = isActive(tab.href) ? tab.active : tab.icon}
				<a
					href={resolve(tab.href)}
					aria-current={isActive(tab.href) ? 'page' : undefined}
					onclick={() => haptic('light')}
					class="tap-sm flex flex-1 flex-col items-center gap-1 rounded-[20px] py-2"
				>
					<span
						class="flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200 {isActive(
							tab.href,
						)
							? 'bg-lime/15'
							: ''}"
					>
						<Icon
							class="size-[21px] transition-colors duration-200 {isActive(tab.href)
								? 'text-lime'
								: 'text-faint'}"
						/>
					</span>
					<span
						class="text-[10.5px] font-medium transition-colors duration-200 {isActive(tab.href)
							? 'text-lime'
							: 'text-faint'}"
					>
						{tab.label}
					</span>
				</a>
			{/each}
		</div>
	</div>
</nav>
