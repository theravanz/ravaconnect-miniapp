<script lang="ts">
        /**
         * Тарифы: статус подписки, выбор длительности (по умолчанию 12 месяцев),
         * 5 тарифных карточек (LITE / BASIC / PRO / ULTRA / CUSTOM),
         * модал операторов LTE и нижняя шторка конструктора CUSTOM.
         * Выбранный тариф публикует кнопку покупки в ui.purchase — она появляется
         * над hotbar и закреплена к экрану (рендерится в BottomBar).
         */

        import { fly } from 'svelte/transition';
        import { quintOut } from 'svelte/easing';
        import PageTitle from '$lib/components/PageTitle.svelte';
        import SegmentedControl from '$lib/components/SegmentedControl.svelte';
        import TariffCard from '$lib/components/TariffCard.svelte';
        import { showToast, ui } from '$lib/stores/app.svelte';
        import { haptic } from '$lib/telegram';
        import { formatFullDate } from '$lib/utils/format';
        import {
                PLANS,
                CUSTOM_RANGE,
                planPricing,
                type DurationMonths,
                type PlanId,
        } from '$lib/tariffs';
        import type { PageProps } from './$types';

        let { data }: PageProps = $props();

        let months = $state<DurationMonths>(12);
        let selected = $state<PlanId | null>(null);

        const fixedPlans = [PLANS.LITE, PLANS.BASIC, PLANS.PRO, PLANS.ULTRA];
        const customPlan = $derived({
                id: 'CUSTOM' as const,
                monthly: CUSTOM_RANGE.min,
                baseGb: null,
                lteGb: 200,
                devices: 30,
                servers: 9,
                image: '/tariffs/custom.png',
        });

        const statusText = $derived(
                `${data.currentPlan} активна до ${formatFullDate(data.expiresAt)}`,
        );

        function select(plan: PlanId): void {
                haptic('light');
                selected = selected === plan ? null : plan;
        }

        function buy(plan: PlanId): void {
                haptic('medium');
                showToast(`${plan} · оплата пока в демо-режиме`, 'check');
        }

        function goto(): void {
                haptic('light');
                showToast('Подписка активна — подключение на главной', 'info');
        }

        /* кнопка покупки над hotbar: следует за выбранным тарифом и длительностью */
        $effect(() => {
                if (!selected || selected === 'CUSTOM') {
                        ui.purchase = null;
                        return;
                }
                const plan = PLANS[selected];
                const isCurrent = plan.id === data.currentPlan;
                const { total } = planPricing(plan.monthly, plan.id, months);
                const period = months === 1 ? 'на 1 месяц' : `на ${months} мес. · ${plan.monthly} ₽/мес`;

                ui.purchase = isCurrent
                        ? {
                                        id: `${plan.id}-current`,
                                        title: 'Перейти',
                                        subtitle: `${plan.id} — ваш текущий тариф`,
                                        action: goto,
                                        dismiss: () => (selected = null),
                                }
                        : {
                                        id: `${plan.id}-${months}`,
                                        title: `Купить ${plan.id}`,
                                        subtitle: period,
                                        price: `${total.toLocaleString('ru-RU')} ₽`,
                                        action: () => buy(plan.id),
                                        dismiss: () => (selected = null),
                                };
        });

        /* уходим со страницы — кнопку убираем */
        $effect(() => () => {
                ui.purchase = null;
        });

        const monthsOptions = ['1', '3', '6', '12'];
        const monthsLabels = ['1 месяц', '3 месяца', '6 месяцев', '12 месяцев'];
        const monthsBinding = {
                get current(): string {
                        return String(months);
                },
                set current(raw: string) {
                        const parsed = Number(raw) as DurationMonths;
                        if ([1, 3, 6, 12].includes(parsed)) months = parsed;
                },
        };
</script>

<svelte:head>
        <title>LIME VPN — Тарифы</title>
        <meta
                name="description"
                content="Тарифы LITE, BASIC, PRO, ULTRA и конструктор CUSTOM: выберите длительность и соберите свою подписку."
        />
</svelte:head>

<PageTitle title="Тарифы" subtitle={statusText} />

<!-- длительность: по умолчанию открывается 12 месяцев -->
<div class="animate-rise mt-5" style:animation-delay="40ms">
        <div class="rounded-[24px] border border-line bg-panel p-4" data-no-impulse>
                <div class="mb-3 flex items-baseline justify-between">
                        <p class="text-[13px] font-medium text-dim">Длительность подписки</p>
                        <p class="text-[11px] text-faint">чем дольше — тем выгоднее</p>
                </div>
                <div in:fly={{ y: 6, duration: 220, easing: quintOut, delay: 60 }}>
                        <SegmentedControl
                                options={monthsOptions}
                                labels={monthsLabels}
                                bind:value={monthsBinding.current}
                                sizeClass="h-10 text-[12.5px]"
                        />
                </div>
        </div>
</div>

<!-- карточки тарифов -->
<div class="mt-4 space-y-4">
        {#each fixedPlans as plan, i (plan.id)}
                <div class="animate-rise" style:animation-delay={`${100 + i * 60}ms`}>
                        <TariffCard
                                {plan}
                                {months}
                                isCurrent={plan.id === data.currentPlan}
                                selected={selected === plan.id}
                                onselect={() => select(plan.id)}
                                onoperators={() => {
                                        haptic('light');
                                        ui.operatorsOpen = true;
                                }}
                        />
                </div>
        {/each}

        <div class="animate-rise" style:animation-delay="340ms">
                <TariffCard
                        plan={customPlan}
                        {months}
                        custom
                        onbuy={() => {
                                haptic('medium');
                                ui.customSheetOpen = true;
                        }}
                        onoperators={() => {
                                haptic('light');
                                ui.operatorsOpen = true;
                        }}
                />
        </div>
</div>

<!-- запас снизу, чтобы последняя карточка не пряталась под кнопкой покупки и hotbar -->
<div class="h-20" aria-hidden="true"></div>
