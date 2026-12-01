<script lang="ts">
        import { page } from '$app/state';
        import { resolve } from '$app/paths';
        import HomeAngle2Bold from '@solar-icons/svelte/bold/home-angle-2';
</script>

<div class="relative z-10 flex min-h-dvh flex-col items-center justify-center px-6 text-center">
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
                class="accent-btn tap mt-6 flex items-center gap-2 rounded-full px-5 py-3 text-[14px] font-bold"
        >
                <HomeAngle2Bold class="size-[18px]" />
                На главную
        </a>
</div>
