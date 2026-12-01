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
        import { resolve } from '$app/paths';
        import Wallet2Bold from '@solar-icons/svelte/bold/wallet-2';
        import PageTitle from '$lib/components/PageTitle.svelte';
        import SegmentedControl from '$lib/components/SegmentedControl.svelte';
        import TariffCard from '$lib/components/TariffCard.svelte';
        import { ui } from '$lib/stores/app.svelte';
        import { haptic } from '$lib/telegram';
        import { formatFullDate } from '$lib/utils/format';
        import { t } from '$lib/i18n';
        import { formatNumber } from '$lib/utils/format';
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

        /* Состояние для модала покупки/апгрейда */
        let upgradeMode = $state<'buy' | 'upgrade' | 'renew'>('buy');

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
                data.currentPlan
                        ? t('tariffs.statusActiveUntil', {
                                  plan: data.currentPlan,
                                  date: formatFullDate(data.expiresAt),
                          })
                        : t('tariffs.noActive'),
        );

        function select(planId: PlanId): void {
                haptic('light');
                selected = selected === planId ? null : planId;
        }

        function openPurchaseModal(planId: PlanId): void {
                haptic('medium');

                const isCurrent = planId === data.currentPlan;
                const hasPlan = data.currentPlan != null;

                if (isCurrent) {
                        upgradeMode = 'renew';
                } else if (hasPlan) {
                        upgradeMode = 'upgrade';
                } else {
                        upgradeMode = 'buy';
                }

                ui.purchaseSheet = {
                        mode: upgradeMode,
                        planId,
                        months,
                        currentPlanId: data.currentPlan,
                };
        }

        /* кнопка покупки над hotbar: следует за выбранным тарифом и длительностью */
        $effect(() => {
                if (!selected || selected === 'CUSTOM') {
                        ui.purchase = null;
                        return;
                }
                const plan = PLANS[selected];
                const isCurrent = plan.id === data.currentPlan;
                const hasPlan = data.currentPlan != null;
                const { total } = planPricing(plan.monthly, plan.id, months);
                const period =
                        months === 1
                                ? t('tariffs.buyFor', { months })
                                : t('tariffs.buyForMany', { months, price: plan.monthly });

                let btnTitle = t('tariffs.buy', { plan: plan.id });
                if (isCurrent) {
                        btnTitle = t('tariffs.renew', { plan: plan.id });
                } else if (hasPlan) {
                        btnTitle = t('tariffs.change', { plan: plan.id });
                }

                ui.purchase = {
                        id: `${plan.id}-${months}`,
                        title: btnTitle,
                        subtitle: period,
                        price: `${formatNumber(total)} ₽`,
                        action: () => openPurchaseModal(plan.id),
                        dismiss: () => (selected = null),
                };
        });

        /* уходим со страницы — кнопку убираем */
        $effect(() => () => {
                ui.purchase = null;
        });

        const monthsOptions = ['1', '3', '6', '12'];
        const monthsLabels = [1, 3, 6, 12].map((count) => t('tariffs.months', { count }));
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
        <title>{t('brand.name')} — {t('tariffs.title')}</title>
        <meta
                name="description"
                content={t('tariffs.seo')}
        />
</svelte:head>

<PageTitle title={t('tariffs.title')} subtitle={statusText} />

<a
        href={resolve('/topup')}
        class="tap mt-4 flex items-center justify-between rounded-[20px] border border-line bg-panel px-4 py-3.5"
>
        <span class="flex items-center gap-2.5">
                <Wallet2Bold class="size-[18px] text-lime" />
                <span class="text-[12px] font-medium text-dim">{t('tariffs.balance')} {formatNumber(ui.balance)} ₽</span>
        </span>
        <span class="text-[12px] font-semibold text-lime">{t('tariffs.topup')}</span>
</a>

<!-- длительность: по умолчанию открывается 12 месяцев -->
<div class="animate-rise mt-5" style:animation-delay="40ms">
        <div class="rounded-[24px] border border-line bg-panel p-4" data-no-impulse>
                <div class="mb-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                        <p class="text-[13px] font-medium text-dim">{t('tariffs.duration')}</p>
                        <p class="text-[11px] text-faint">{t('tariffs.durationHint')}</p>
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
