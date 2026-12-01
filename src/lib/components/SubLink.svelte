<script lang="ts">
        import LinkMinimalisticBold from '@solar-icons/svelte/bold/link-minimalistic';
        import CopyBold from '@solar-icons/svelte/bold/copy';
        import CheckBold from '@solar-icons/svelte/bold/check';
        import { haptic } from '$lib/telegram';
        import { showToast } from '$lib/stores/app.svelte';
        import { t } from '$lib/i18n';

        let { url }: { url: string } = $props();

        let revealed = $state(false);
        let copied = $state(false);
        let hideTimer: ReturnType<typeof setTimeout> | undefined;

        function reveal(): void {
                clearTimeout(hideTimer);
                revealed = true;
        }

        function scheduleHide(): void {
                clearTimeout(hideTimer);
                hideTimer = setTimeout(() => (revealed = false), 600);
        }

        async function copy(): Promise<void> {
                reveal();
                try {
                        await navigator.clipboard.writeText(url);
                } catch {
                        // резервный путь для старых webview
                        const area = document.createElement('textarea');
                        area.value = url;
                        area.style.position = 'fixed';
                        area.style.opacity = '0';
                        document.body.append(area);
                        area.select();
                        document.execCommand('copy');
                        area.remove();
                }
                copied = true;
                haptic('success');
                showToast(t('sublink.copy'), 'link');
                setTimeout(() => (copied = false), 2200);
        }
</script>

<button
        type="button"
        class="tap flex w-full items-center gap-3 rounded-[24px] border border-line bg-panel px-4 py-4 text-left"
        onmouseenter={reveal}
        onmouseleave={scheduleHide}
        onpointerdown={reveal}
        onclick={copy}
        data-no-impulse
        aria-label={t('sublink.copyHint')}
>
        <span class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-lime/10 text-lime">
                <LinkMinimalisticBold class="size-[18px]" />
        </span>

        <span class="min-w-0 flex-1">
                <span class="block text-[10.5px] font-semibold tracking-[0.14em] text-faint uppercase">
                        {t('sublink.title')}
                </span>
                <span
                        class="mt-0.5 block truncate text-[13.5px] font-medium transition-all duration-300 {revealed
                                ? 'text-fog/95 blur-none select-text'
                                : 'text-fog/80 blur-[5px] select-none'}"
                        aria-hidden={!revealed}
                >
                        {url}
                </span>
        </span>

        <span
                class="flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors {copied
                        ? 'text-lime'
                        : 'text-dim'}"
        >
                {#if copied}
                        <CheckBold class="size-[19px]" />
                {:else}
                        <CopyBold class="size-[19px]" />
                {/if}
        </span>
</button>
