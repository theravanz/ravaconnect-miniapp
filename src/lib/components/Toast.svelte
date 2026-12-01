<script lang="ts">
        import { fade, fly } from 'svelte/transition';
        import { backOut } from 'svelte/easing';
        import { ui } from '$lib/stores/app.svelte';
        import CheckCircleBold from '@solar-icons/svelte/bold/check-circle';
        import LinkBold from '@solar-icons/svelte/bold/link';
        import InfoCircleBold from '@solar-icons/svelte/bold/info-circle';

        const icons = {
                check: CheckCircleBold,
                link: LinkBold,
                info: InfoCircleBold,
        } as const;

        const Icon = $derived(ui.toast ? icons[ui.toast.icon] : icons.info);
</script>

{#if ui.toast}
        {#key ui.toast.id}
                <div
                        class="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+96px)] z-[70] flex justify-center px-6"
                        in:fly={{ y: 18, duration: 320, easing: backOut }}
                        out:fade={{ duration: 160 }}
                >
                        <div class="glass flex items-center gap-2 rounded-full px-4 py-2.5 shadow-2xl">
                                <Icon class="size-[17px] text-lime" />
                                <span class="text-[13px] font-medium text-fog">{ui.toast.message}</span>
                        </div>
                </div>
        {/key}
{/if}
