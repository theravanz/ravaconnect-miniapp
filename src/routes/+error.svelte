<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import HouseFill from '~icons/ph/house-fill';
</script>

<div class="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
	<p class="font-display text-[56px] font-bold leading-none text-lime/90">
		{page.status}
	</p>
	<p class="mt-3 text-[15.5px] font-medium">
		{page.error?.message ?? 'Что-то пошло не так'}
	</p>
	<p class="mt-2 max-w-[280px] text-[13px] leading-relaxed text-dim">
		Страница недоступна или была перемещена. Вернитесь на главную и продолжите работу с подпиской.
	</p>
	<a
		href={resolve('/')}
		class="tap mt-6 flex items-center gap-2 rounded-full bg-lime px-5 py-3 text-[14px] font-semibold text-ink shadow-[0_12px_30px_-10px_rgba(159,232,112,0.5)]"
	>
		<HouseFill class="size-[18px]" />
		На главную
	</a>
</div>
