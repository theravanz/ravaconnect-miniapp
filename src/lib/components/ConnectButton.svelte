<script lang="ts">
        import BoltBold from '@solar-icons/svelte/bold/bolt';
        import AltArrowRightBold from '@solar-icons/svelte/bold/alt-arrow-right';
        import { getWebApp, haptic, openExternal } from '$lib/telegram';
        import { showToast } from '$lib/stores/app.svelte';
        import { t } from '$lib/i18n';

        let { url }: { url: string } = $props();

        function connect(): void {
                haptic('medium');
                if (getWebApp()) {
                        openExternal(url);
                } else {
                        showToast(t('connect.openInTelegram'), 'info');
                }
        }
</script>

<button
        type="button"
        class="accent-btn tap flex w-full items-center justify-center gap-2.5 rounded-[24px] py-4 text-[15.5px] font-bold"
        onclick={connect}
        data-no-impulse
>
        <BoltBold class="size-[19px]" />
        {t('connect.button')}
        <AltArrowRightBold class="size-[18px]" />
</button>
