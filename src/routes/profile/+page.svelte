<script lang="ts">
        import Header from '$lib/components/Header.svelte';
        import Placeholder from '$lib/components/Placeholder.svelte';
        import SettingsMinimalisticBold from '@solar-icons/svelte/bold/settings-minimalistic';
        import { getIdentity } from '$lib/telegram';

        let identity = $state(getIdentity());

        const initials = $derived(
                (identity.displayName || 'LIME')
                        .trim()
                        .split(/\s+/)
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase(),
        );
</script>

<svelte:head>
        <title>LIME VPN — Профиль</title>
</svelte:head>

<Header />

<section
        class="animate-rise mt-6 flex flex-col items-center rounded-[28px] border border-line bg-panel px-6 py-8 text-center"
        data-no-impulse
>
        {#if identity.photoUrl}
                <img
                        src={identity.photoUrl}
                        alt="Аватар пользователя"
                        class="size-16 rounded-full object-cover ring-1 ring-lime/25"
                />
        {:else}
                <div
                        class="flex size-16 items-center justify-center rounded-full bg-gradient-to-br from-lime/35 via-lime/15 to-lime/5 ring-1 ring-lime/25"
                >
                        <span class="text-[18px] font-semibold text-lime">{initials}</span>
                </div>
        {/if}
        <p class="mt-3 text-[16px] font-semibold">{identity.displayName || 'Профиль'}</p>
        <p class="mt-1 text-[12.5px] text-dim">@{identity.username}</p>
        {#if identity.source === 'mock'}
                <p class="mt-3 rounded-full bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-faint">
                        демо-режим · откройте в Telegram
                </p>
        {/if}
</section>

<Placeholder
        title="Настройки в разработке"
        text="Здесь появятся уведомления, смена языка, темы оформления и управление устройствами."
>
        {#snippet icon()}
                <SettingsMinimalisticBold class="size-7" />
        {/snippet}
</Placeholder>
