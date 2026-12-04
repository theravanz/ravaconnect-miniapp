<script lang="ts">
        import BellBold from '@solar-icons/svelte/bold/bell';
        import { getIdentity, haptic } from '$lib/telegram';
        import { ui } from '$lib/stores/app.svelte';
        import { session } from '$lib/stores/session.svelte';
        import { t } from '$lib/i18n';

        const identity = $derived(
                session.payload
                        ? {
                                        displayName: session.payload.user.displayName,
                                        username: session.payload.user.username ?? `id${session.payload.user.telegramId}`,
                                        photoUrl: session.payload.user.photoUrl,
                                }
                        : getIdentity(),
        );

        const initials = $derived.by(() => {
                const name = identity?.displayName ?? '';
                const parts = name
                        .trim()
                        .split(/\s+/)
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join('');
                return parts.toUpperCase() || 'R';
        });
</script>

<header class="flex items-center gap-3 pt-1">
        <div class="relative">
                {#if identity?.photoUrl}
                        <img
                                src={identity.photoUrl}
                                alt={t('profile.avatarAlt')}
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
                        {t('header.greeting', { name: identity?.displayName || t('common.username') })}
                </p>
                <p class="truncate text-[12.5px] text-dim">@{identity?.username || t('common.username')}</p>
        </div>

        <button
                type="button"
                class="tap glass relative flex size-11 shrink-0 items-center justify-center rounded-full text-fog"
                aria-label={t('header.notifications')}
                onclick={() => {
                        ui.notificationsOpen = true;
                        haptic('light');
                }}
        >
                <BellBold class="size-[19px]" />
                {#if ui.unreadNotifications}
                        <span class="absolute top-2 right-2 size-2 rounded-full bg-lime ring-2 ring-night"></span>
                {/if}
        </button>
</header>
