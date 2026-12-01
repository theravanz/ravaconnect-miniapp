<script lang="ts">
        import TextAlignCenterBold from '@solar-icons/svelte/bold/text-align-center';
        import { getIdentity, haptic } from '$lib/telegram';
        import { toggleMenu } from '$lib/stores/app.svelte';

        let identity = $state(getIdentity());

        const initials = $derived.by(() => {
                const name = identity?.displayName ?? '';
                const parts = name
                        .trim()
                        .split(/\s+/)
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join('');
                return parts.toUpperCase() || 'L';
        });
</script>

<header class="flex items-center gap-3 pt-1">
        <div class="relative">
                {#if identity?.photoUrl}
                        <img
                                src={identity.photoUrl}
                                alt="Аватар пользователя"
                                class="size-11 rounded-full object-cover ring-1 ring-line"
                        />
                {:else}
                        <div
                                class="flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-lime/35 via-lime/15 to-lime/5 ring-1 ring-lime/25"
                        >
                                <span class="text-[14px] font-semibold tracking-wide text-lime">{initials}</span>
                        </div>
                {/if}
                <span class="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-night bg-lime"
                ></span>
        </div>

        <div class="min-w-0 flex-1">
                <p class="truncate text-[16.5px] font-semibold tracking-tight">
                        Привет, {identity?.displayName || 'друг'}
                </p>
                <p class="truncate text-[12.5px] text-dim">@{identity?.username || 'username'}</p>
        </div>

        <button
                type="button"
                class="tap glass flex size-11 shrink-0 items-center justify-center rounded-full text-fog"
                aria-label="Открыть меню"
                onclick={() => {
                        toggleMenu();
                        haptic('light');
                }}
        >
                <TextAlignCenterBold class="size-[19px]" />
        </button>
</header>
