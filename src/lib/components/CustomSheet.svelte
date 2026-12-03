<script lang="ts">
        /**
         * Нижняя шторка «Собрать тариф CUSTOM»:
         *  - выезжает снизу, фон блюрится и отдаляется (iOS-динамика через ui.sheetOpen);
         *  - закрывается: тянем верхний край вниз, клик по фону, крестик;
         *  - ползунки трафик / LTE / устройства; на максимуме — переливание
         *    и лёгкая пульсация импульсов на пиксельном фоне;
         *  - внизу крупная цена за месяц, за весь период и выгода в рублях.
         */

        import { fade, fly } from 'svelte/transition';
        import { cubicIn, quintOut } from 'svelte/easing';
        import CloseBold from '@solar-icons/svelte/bold/close';
        import AddBold from '@solar-icons/svelte/bold/add';
        import MinusBold from '@solar-icons/svelte/bold/minus';
        import Server2Bold from '@solar-icons/svelte/bold/server-2';
        import DevicesBold from '@solar-icons/svelte/bold/devices';
        import SegmentedControl from './SegmentedControl.svelte';
        import StepSlider from './StepSlider.svelte';
        import { haptic } from '$lib/telegram';
        import { ui } from '$lib/stores/app.svelte';
        import { fireImpulse } from '$lib/stores/pixels.svelte';
        import { pluralRu } from '$lib/utils/format';
        import { t } from '$lib/i18n';
        import { formatNumber } from '$lib/utils/format';
        import {
                customIsMax,
                customMonthly,
                customRange,
                durationLabel,
                planPricing,
                type DurationMonths,
        } from '$lib/tariffs';
        import { catalog } from '$lib/stores/catalog.svelte';

        let { open, onclose }: { open: boolean; onclose: () => void } = $props();

        /* сборка: по умолчанию 12 месяцев, минимум по остальным ползункам */
        let months = $state<DurationMonths>(12);
        let trafficIdx = $state(0);
        let lteIdx = $state(0);
        let devices = $state(1);

        /* актуальные параметры CUSTOM из базы бота */
        const CUSTOM_TRAFFIC = $derived(catalog.data.custom.traffic);
        const CUSTOM_LTE = $derived(catalog.data.custom.lte);
        const CUSTOM_DEVICE_MAX = $derived(catalog.data.custom.deviceMax);
        const CUSTOM_DEVICE_PRICE = $derived(catalog.data.custom.devicePrice);
        const CUSTOM_SERVERS = $derived(catalog.data.custom.servers);

        /* каталог может прийти позже — подрезаем индексы под его длину */
        const trafficIdxSafe = $derived(
                Math.min(trafficIdx, Math.max(0, CUSTOM_TRAFFIC.length - 1)),
        );
        const lteIdxSafe = $derived(Math.min(lteIdx, Math.max(0, CUSTOM_LTE.length - 1)));

        const monthly = $derived(
                customMonthly(catalog.data.custom, trafficIdxSafe, lteIdxSafe, devices),
        );
        const pricing = $derived(
                planPricing(monthly, 'CUSTOM', months, customRange(catalog.data.custom)),
        );
        const trafficMax = $derived(trafficIdxSafe === CUSTOM_TRAFFIC.length - 1);
        const allMax = $derived(
                customIsMax(catalog.data.custom, trafficIdxSafe, lteIdxSafe, devices),
        );

        const trafficStep = $derived(CUSTOM_TRAFFIC[trafficIdxSafe]);
        const trafficText = $derived(
                trafficStep.gb == null
                        ? '∞'
                        : trafficStep.gb >= 1024
                          ? ui.language === 'ru'
                                  ? '1 ТБ'
                                  : '1 TB'
                          : `${trafficStep.gb} ${ui.language === 'ru' ? 'ГБ' : 'GB'}`,
        );
        const lteText = $derived(
                CUSTOM_LTE[lteIdxSafe].gb === 0
                        ? '0'
                        : `${CUSTOM_LTE[lteIdxSafe].gb} ${ui.language === 'ru' ? 'ГБ' : 'GB'}`,
        );
        const devicesText = $derived(
                `${devices} ${ui.language === 'ru'
                        ? pluralRu(devices, ['устройство', 'устройства', 'устройств'])
                        : t('tariffs.devices')}`,
        );

        /* продолжительность и устройства: бинды через доступоры */
        const monthsBinding = {
                get current(): string {
                        return String(months);
                },
                set current(raw: string) {
                        const parsed = Number(raw) as DurationMonths;
                        if ([1, 3, 6, 12].includes(parsed)) months = parsed;
                },
        };
        const devicesBinding = {
                get current(): number {
                        return devices - 1;
                },
                set current(idx: number) {
                        devices = Math.min(CUSTOM_DEVICE_MAX, Math.max(1, idx + 1));
                },
        };

        function close(): void {
                onclose();
        }

        /* синхронизация глубины фона */
        $effect(() => {
                ui.sheetOpen = open;
                return () => {
                        ui.sheetOpen = false;
                };
        });

        /* мягкая пульсация фона, когда трафик ушёл в бесконечность */
        $effect(() => {
                if (!open || !trafficMax) return;
                const id = setInterval(() => {
                        fireImpulse(window.innerWidth / 2, window.innerHeight * 0.62, 0.22);
                }, 2600);
                return () => clearInterval(id);
        });

        /* разовый «залп» при полной максималке */
        $effect(() => {
                if (!open || !allMax) return;
                fireImpulse(window.innerWidth / 2, window.innerHeight * 0.5, 0.4);
                haptic('success');
        });

        /* drag-to-close за верхний край */
        let dragging = $state(false);
        let dragY = $state(0);
        let startY = 0;
        let startT = 0;

        function dragStart(event: PointerEvent): void {
                dragging = true;
                startY = event.clientY;
                startT = performance.now();
                (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        }

        function dragMove(event: PointerEvent): void {
                if (!dragging) return;
                dragY = Math.max(0, event.clientY - startY);
        }

        function dragEnd(): void {
                if (!dragging) return;
                dragging = false;
                const velocity = dragY / Math.max(1, performance.now() - startT);
                if (dragY > 120 || velocity > 0.55) {
                        close();
                }
                dragY = 0;
        }

        function buy(): void {
                ui.purchaseSheet = {
                        mode: 'buy',
                        planId: 'CUSTOM',
                        months,
                        monthly,
                        devices,
                        trafficIdx: trafficIdxSafe,
                        lteIdx: lteIdxSafe,
                };
                onclose();
                haptic('medium');
        }

        const sheetTransform = $derived(dragY > 0 ? `translateY(${dragY}px)` : 'translateY(0)');
</script>

{#if open}
        <div class="fixed inset-0 z-50">
                <!-- фон: клик закрывает -->
                <button
                        type="button"
                        aria-label={t('custom.close')}
                        class="absolute inset-0 h-full w-full cursor-default bg-night/55 backdrop-blur-md"
                        transition:fade={{ duration: 260 }}
                        onclick={close}
                ></button>

                <!-- шторка -->
                <div
                        class="absolute inset-x-0 bottom-0 z-10"
                        in:fly={{ y: 760, duration: 480, easing: quintOut }}
                        out:fly={{ y: 760, duration: 280, easing: cubicIn }}
                >
                        <div
                                class="mx-auto flex max-h-[92dvh] w-full max-w-[430px] flex-col rounded-t-[30px] border-t border-line bg-raised/97 shadow-[0_-24px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
                                style:transform={sheetTransform}
                                style:transition={dragging
                                        ? 'none'
                                        : 'transform 420ms cubic-bezier(0.32, 0.72, 0, 1)'}
                        >
                                <!-- верхний край: тянем вниз, чтобы закрыть -->
                                <div
                                        class="shrink-0 cursor-grab touch-none pt-3 pb-1 active:cursor-grabbing"
                                        role="separator"
                                        aria-orientation="horizontal"
                                        aria-label={t('custom.dragToClose')}
                                        onpointerdown={dragStart}
                                        onpointermove={dragMove}
                                        onpointerup={dragEnd}
                                        onpointercancel={dragEnd}
                                >
                                        <div class="mx-auto h-1.5 w-11 rounded-full bg-white/30"></div>
                                </div>

                                <!-- скроллируемое содержимое -->
                                <div class="min-h-0 flex-1 overflow-y-auto px-6 pt-2 pb-6">
                                        <!-- шапка: CUSTOM + крестик -->
                                        <div class="flex items-start justify-between gap-3">
                                                <div class="relative">
                                                        <h2
                                                                class="font-display text-[26px] leading-none font-bold tracking-[0.06em] {allMax
                                                                        ? 'shimmer-text'
                                                                        : 'text-fog'}"
                                                        >
                                                                CUSTOM
                                                        </h2>
                                                        <p class="mt-1.5 text-[12.5px] text-dim">
                                                                {t('custom.subtitle')}
                                                        </p>
                                                </div>
                                                <button
                                                        type="button"
                                                        class="tap flex size-10 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-dim"
                                                        aria-label={t('common.close')}
                                                        onclick={close}
                                                >
                                                        <CloseBold class="size-[18px]" />
                                                </button>
                                        </div>

                                        <!-- длительность -->
                                        <div class="mt-6">
                                                <p class="mb-2 text-[13px] font-medium text-dim">{t('custom.duration')}</p>
                                                <SegmentedControl
                                                        options={['1', '3', '6', '12']}
                                                        labels={[1, 3, 6, 12].map((count) => t('tariffs.months', { count }))}
                                                        bind:value={monthsBinding.current}
                                                        sizeClass="h-10 text-[13px]"
                                                />
                                        </div>

                                        <!-- трафик в месяц -->
                                        <div class="mt-7" data-no-impulse>
                                                <StepSlider
                                                        label={t('custom.baseTraffic')}
                                                        valueText={trafficText}
                                                        steps={CUSTOM_TRAFFIC}
                                                        bind:value={trafficIdx}
                                                        shimmer={trafficMax}
                                                />
                                        </div>

                                        <!-- LTE -->
                                        <div class="mt-6" data-no-impulse>
                                                <StepSlider
                                                        label={t('custom.lteTraffic')}
                                                        valueText={lteText}
                                                        steps={CUSTOM_LTE}
                                                        bind:value={lteIdx}
                                                />
                                        </div>

                                        <!-- устройства -->
                                        <div class="mt-7" data-no-impulse>
                                                <div class="flex items-center justify-between gap-3">
                                                        <div class="flex items-center gap-2">
                                                                <DevicesBold class="size-[17px] text-lime" />
                                                                <p class="text-[13px] font-medium text-dim">{t('custom.devices')}</p>
                                                        </div>
                                                        <div class="flex items-center gap-2.5">
                                                                <button
                                                                        type="button"
                                                                        class="tap-sm flex size-9 items-center justify-center rounded-full bg-white/[0.07] text-fog ring-1 ring-white/10 disabled:opacity-35"
                                                                        aria-label={t('custom.lessDevices')}
                                                                        disabled={devices <= 1}
                                                                        onclick={() => {
                                                                                devices--;
                                                                                haptic('light');
                                                                        }}
                                                                >
                                                                        <MinusBold class="size-[16px]" />
                                                                </button>
                                                                <span
                                                                        class="min-w-9 text-center font-display text-[15px] font-semibold {devices >=
                                                                        CUSTOM_DEVICE_MAX
                                                                                ? 'text-lime-bright'
                                                                                : 'text-fog'}"
                                                                >
                                                                        {devicesText}
                                                                </span>
                                                                <button
                                                                        type="button"
                                                                        class="tap-sm flex size-9 items-center justify-center rounded-full bg-white/[0.07] text-fog ring-1 ring-white/10 disabled:opacity-35"
                                                                        aria-label={t('custom.moreDevices')}
                                                                        disabled={devices >= CUSTOM_DEVICE_MAX}
                                                                        onclick={() => {
                                                                                devices++;
                                                                                haptic('light');
                                                                        }}
                                                                >
                                                                        <AddBold class="size-[16px]" />
                                                                </button>
                                                        </div>
                                                </div>
                                                <div class="mt-2.5">
                                                        <StepSlider
                                                                label={t('custom.deviceCount')}
                                                                valueText={String(devices)}
                                                                steps={Array.from({ length: CUSTOM_DEVICE_MAX }, (_, i) => ({
                                                                        label: String(i + 1),
                                                                }))}
                                                                bind:value={devicesBinding.current}
                                                                sparseLabels
                                                        />
                                                </div>
                                                <p class="mt-1.5 text-[11px] text-faint">
                                                        {t('custom.extraDevicePrice', { price: CUSTOM_DEVICE_PRICE })}
                                                </p>
                                        </div>

                                        <!-- серверы включены -->
                                        <div
                                                class="mt-6 flex items-center gap-2.5 rounded-2xl bg-white/[0.045] p-3.5 ring-1 ring-white/[0.05] ring-inset"
                                        >
                                                <span
                                                        class="flex size-8 shrink-0 items-center justify-center rounded-xl bg-lime/10 text-lime"
                                                >
                                                        <Server2Bold class="size-[17px]" />
                                                </span>
                                                <p class="text-[12.5px] text-dim">
                                                        {t('custom.allServers', { count: CUSTOM_SERVERS })}
                                                </p>
                                        </div>
                                </div>

                                <!-- цена + покупка -->
                                <div
                                        class="shrink-0 border-t border-line bg-raised/97 px-6 pt-4 pb-[max(env(safe-area-inset-bottom),16px)] backdrop-blur-2xl"
                                >
                                        <div class="flex items-end justify-between gap-3">
                                                <div>
                                                        <div class="flex items-baseline gap-1.5">
                                                                <span
                                                                        class="font-display text-[34px] leading-none font-bold tracking-tight {allMax
                                                                                ? 'shimmer-text'
                                                                                : 'text-lime'}"
                                                                >
                                                                        {monthly}
                                                                </span>
                                                                <span class="text-[13px] font-medium text-dim">{t('custom.month')}</span>
                                                        </div>
                                                        <p class="mt-1.5 text-[12px] text-dim">
                                                                {formatNumber(pricing.total)} ₽ ·
                                                                {durationLabel(months).toLowerCase()}
                                                        </p>
                                                </div>
                                                {#if pricing.benefit > 0}
                                                        <span
                                                                class="mb-0.5 rounded-full bg-lime/12 px-3 py-1.5 text-[11.5px] font-semibold text-lime-bright"
                                                        >
                                                                {t('custom.benefit', {
                                                                        amount: formatNumber(pricing.benefit),
                                                                        percent: Math.round(pricing.rate * 100),
                                                                })}
                                                        </span>
                                                {/if}
                                        </div>

                                        <button
                                                type="button"
                                                class="accent-btn tap mt-4 w-full rounded-2xl py-4 text-[15.5px] font-bold"
                                                onclick={buy}
                                        >
                                                {t('custom.buy')}
                                        </button>
                                </div>
                        </div>
                    </div>
            </div>
{/if}
