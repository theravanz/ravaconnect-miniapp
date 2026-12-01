<script lang="ts">
        /**
         * Карточка тарифа «трафик — герой».
         *
         * Структура (сверху вниз):
         *  1. шапка: название + «Текущий», справа — цена за месяц и итог за период;
         *  2. HERO-блок: огромные цифры базового трафика + большое изображение тарифа справа
         *     (под PNG без фона: слот фиксированного размера, картинка вписывается через object-contain);
         *  3. две плитки: количество серверов и количество устройств;
         *  4. отдельный блок LTE с объёмом и операторами.
         *
         * Кнопка покупки в карточке больше не рисуется: при выборе тарифа она появляется
         * над нижним меню (см. BottomBar / ui.purchase), закреплённая к экрану.
         */

        import CloudStorageBold from '@solar-icons/svelte/bold/cloud-storage';
        import SignalHighBold from '@solar-icons/svelte/bold/signal-high';
        import DevicesBold from '@solar-icons/svelte/bold/devices';
        import ServerSquareBold from '@solar-icons/svelte/bold/server-square';
        import AddBold from '@solar-icons/svelte/bold/add';
        import CheckCircleBold from '@solar-icons/svelte/bold/check-circle';
        import { pluralRu } from '$lib/utils/format';
        import { planPricing, type DurationMonths, type PlanInfo } from '$lib/tariffs';

        let {
                plan,
                months,
                isCurrent = false,
                selected = false,
                custom = false,
                onselect,
                onbuy,
                onoperators,
        }: {
                plan: PlanInfo;
                months: DurationMonths;
                isCurrent?: boolean;
                selected?: boolean;
                custom?: boolean;
                onselect?: () => void;
                /** Только для CUSTOM: открыть конструктор. */
                onbuy?: () => void;
                onoperators?: () => void;
        } = $props();

        const pricing = $derived(planPricing(plan.monthly, plan.id, months));
        const discountPct = $derived(Math.round(pricing.rate * 100));

        /* ── базовый трафик (герой) ── */
        const unlimited = $derived(!custom && plan.baseGb == null);
        const gbNumber = $derived(custom ? '50' : unlimited ? '∞' : String(plan.baseGb));
        const gbCaption = $derived(
                custom ? 'до безлимита' : unlimited ? 'безлимитный трафик' : 'базового трафика',
        );
        /*
         * Размер цифры — в cqw (ширина HERO-блока), чтобы на любом экране
         * от 320 до 430px число занимало свою колонку и не наезжало на картинку.
         */
        const gbFontSize = $derived(
                unlimited
                        ? 'clamp(72px, 27cqw, 104px)'
                        : gbNumber.length <= 2
                                ? 'clamp(50px, 20cqw, 78px)'
                                : gbNumber.length === 3
                                        ? 'clamp(38px, 15cqw, 60px)'
                                        : 'clamp(32px, 11.5cqw, 48px)',
        );

        /* ── плитки ── */
        const serversLabel = $derived(pluralRu(plan.servers, ['сервер', 'сервера', 'серверов']));
        const devicesLabel = $derived(pluralRu(plan.devices, ['устройство', 'устройства', 'устройств']));

        /* ── LTE ── */
        const hasLte = $derived(custom || plan.lteGb != null);
        const lteNumber = $derived(custom ? '200' : plan.lteGb == null ? '' : String(plan.lteGb));

        const providers = [
                { name: 'Билайн', letter: 'Б', class: 'bg-[#ffd60a] text-black' },
                { name: 'Т2', letter: 'T2', class: 'bg-white text-black' },
                { name: 'МегаФон', letter: 'М', class: 'bg-[#00b95c] text-white' },
                { name: 'МТС', letter: 'М', class: 'bg-[#e30611] text-white' },
        ] as const;

        function activate(): void {
                if (custom) {
                        onbuy?.(); // куда ни нажми — открывается конструктор
                        return;
                }
                onselect?.();
        }

        function onKeydown(event: KeyboardEvent): void {
                if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        activate();
                }
        }
</script>

<article
        class="relative overflow-hidden rounded-[30px] border p-3.5 transition-all duration-300 {selected ||
        custom
                ? 'border-lime/60 bg-raised shadow-[0_0_0_1px_rgba(159,232,112,0.35),0_18px_44px_-24px_rgba(126,224,92,0.35)]'
                : 'border-line bg-panel'}"
        data-no-impulse
>
        <div
                class="cursor-pointer"
                role="button"
                tabindex="0"
                aria-pressed={selected}
                onclick={activate}
                onkeydown={onKeydown}
        >
                <!-- ───── 1. шапка: название + цена ───── -->
                <div class="flex items-start justify-between gap-3 px-1.5 pt-1">
                        <div class="min-w-0">
                                <div class="flex items-center gap-2">
                                        <h3 class="font-display text-[19px] font-bold tracking-[0.08em] text-fog">
                                                {plan.id}
                                        </h3>
                                        {#if isCurrent}
                                                <span
                                                        class="flex items-center gap-1 rounded-full bg-lime/15 px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-lime-bright"
                                                >
                                                        <CheckCircleBold class="size-[12px]" />
                                                        Текущий
                                                </span>
                                        {/if}
                                </div>
                                <p class="mt-1.5 text-[12px] leading-snug text-dim">
                                        {#if custom}
                                                до 1 599 ₽/мес
                                        {:else}
                                                {pricing.total.toLocaleString('ru-RU')} ₽ за {months === 1 ? '1 месяц' : `${months} мес.`}
                                        {/if}
                                </p>
                        </div>

                        <div class="shrink-0 text-right">
                                <p class="flex items-baseline justify-end gap-1">
                                        {#if custom}<span class="text-[12px] font-medium text-dim">от</span>{/if}
                                        <span class="font-display text-[26px] leading-none font-bold tracking-tight text-lime">
                                                {plan.monthly}
                                        </span>
                                        <span class="text-[12px] font-medium text-dim">₽/мес</span>
                                </p>
                                {#if !custom && months > 1 && pricing.benefit > 0}
                                        <p class="mt-1.5 flex items-center justify-end gap-1.5 text-[11.5px] font-semibold text-lime-bright">
                                                выгода {pricing.benefit.toLocaleString('ru-RU')} ₽
                                                {#if discountPct > 0}
                                                        <span class="rounded-full bg-lime/12 px-1.5 py-0.5 text-[10.5px]">
                                                                −{discountPct}%
                                                        </span>
                                                {/if}
                                        </p>
                                {/if}
                        </div>
                </div>

                <!-- ───── 2. HERO: гигабайты + большая картинка ───── -->
                <div
                        class="relative mt-3.5 overflow-hidden rounded-[24px] border border-white/[0.07] bg-linear-to-br from-white/[0.075] via-white/[0.03] to-lime/[0.06]"
                >
                        <!-- мягкое свечение за картинкой (под PNG без фона) -->
                        <div
                                class="pointer-events-none absolute top-1/2 -right-12 size-[230px] -translate-y-1/2 rounded-full bg-lime/[0.16] blur-3xl"
                                aria-hidden="true"
                        ></div>

                        <div class="@container relative flex min-h-[196px] items-stretch">
                                <!-- цифры -->
                                <div class="relative z-10 flex min-w-0 flex-1 flex-col justify-between py-5 pl-5">
                                        <p
                                                class="flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[0.14em] text-dim uppercase"
                                        >
                                                <CloudStorageBold class="size-[14px] text-lime" />
                                                Трафик
                                        </p>

                                        <div>
                                                <div class="flex items-end gap-1.5">
                                                        {#if custom}
                                                                <span class="pb-[0.35em] text-[14px] font-semibold text-dim">от</span>
                                                        {/if}
                                                        <span
                                                                class="gb-number font-display font-bold tracking-[-0.045em] {unlimited
                                                                        ? 'leading-[0.78]'
                                                                        : 'leading-[0.9]'}"
                                                                style:font-size={gbFontSize}
                                                        >
                                                                {gbNumber}
                                                        </span>
                                                </div>
                                                <p class="mt-2 flex items-baseline gap-1.5 leading-none">
                                                        {#if !unlimited}
                                                                <span class="font-display text-[20px] font-bold text-fog">ГБ</span>
                                                        {/if}
                                                        <span class="text-[12.5px] text-dim">{gbCaption}</span>
                                                </p>
                                        </div>

                                        {#if plan.bonus}
                                                <span
                                                        class="mt-2 w-fit rounded-full bg-lime/15 px-2.5 py-1 text-[11px] font-semibold text-lime-bright"
                                                >
                                                        {plan.bonus}
                                                </span>
                                        {/if}
                                </div>

                                <!--
                                        СЛОТ ПОД КАРТИНКУ ТАРИФА (PNG без фона).
                                        Слот: 48% ширины блока × 196px+ (≈150–175px). Любая картинка
                                        вписывается целиком (object-contain) и центрируется,
                                        под ней — мягкая тень-«подставка».
                                -->
                                <div class="tariff-art relative w-[48%] shrink-0" aria-hidden="true">
                                        <div
                                                class="absolute bottom-4 left-1/2 h-4 w-[96px] -translate-x-1/2 rounded-[50%] bg-black/55 blur-md"
                                        ></div>
                                        <img
                                                src={plan.image}
                                                alt=""
                                                loading="lazy"
                                                draggable="false"
                                                class="absolute inset-0 m-auto size-full object-contain object-center p-1.5 select-none"
                                        />
                                </div>
                        </div>
                </div>

                <!-- ───── 3. серверы / устройства ───── -->
                <div class="mt-2.5 grid grid-cols-2 gap-2.5">
                        <div class="flex items-center gap-3 rounded-[20px] border border-white/[0.07] bg-white/[0.035] px-3.5 py-3">
                                <span class="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-lime/12">
                                        <ServerSquareBold class="size-[20px] text-lime" />
                                </span>
                                <div class="min-w-0">
                                        <p class="font-display text-[26px] leading-none font-bold tracking-tight text-fog">
                                                {plan.servers}
                                        </p>
                                        <p class="mt-1 truncate text-[11.5px] text-dim">{serversLabel}</p>
                                </div>
                        </div>

                        <div class="flex items-center gap-3 rounded-[20px] border border-white/[0.07] bg-white/[0.035] px-3.5 py-3">
                                <span class="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-lime/12">
                                        <DevicesBold class="size-[20px] text-lime" />
                                </span>
                                <div class="min-w-0">
                                        <p class="flex items-baseline gap-1 font-display leading-none font-bold text-fog">
                                                {#if custom}<span class="text-[12px] font-semibold text-dim">до</span>{/if}
                                                <span class="text-[26px] tracking-tight">{plan.devices}</span>
                                        </p>
                                        <p class="mt-1 truncate text-[11.5px] text-dim">{devicesLabel}</p>
                                </div>
                        </div>
                </div>

                <!-- ───── 4. LTE: отдельный блок ───── -->
                <div
                        class="mt-2.5 rounded-[20px] border px-4 py-3.5 {hasLte
                                ? 'border-lime/20 bg-lime/[0.055]'
                                : 'border-white/[0.06] bg-white/[0.02]'}"
                >
                        <div class="flex items-center gap-3">
                                <span
                                        class="flex size-10 shrink-0 items-center justify-center rounded-2xl {hasLte
                                                ? 'bg-lime/15 text-lime'
                                                : 'bg-white/[0.05] text-faint'}"
                                >
                                        <SignalHighBold class="size-[20px]" />
                                </span>
                                <div class="min-w-0 flex-1">
                                        <p class="text-[14px] font-semibold {hasLte ? 'text-fog' : 'text-dim'}">LTE</p>
                                        <p class="truncate text-[11.5px] text-faint">
                                                {hasLte ? 'работает на мобильном интернете' : 'не входит в тариф'}
                                        </p>
                                </div>
                                {#if hasLte}
                                        <p class="flex shrink-0 items-baseline gap-1">
                                                {#if custom}<span class="text-[12px] font-semibold text-dim">до</span>{/if}
                                                <span class="font-display text-[26px] leading-none font-bold tracking-tight text-lime">
                                                        {lteNumber}
                                                </span>
                                                <span class="font-display text-[13px] font-bold text-fog/85">ГБ</span>
                                        </p>
                                {:else}
                                        <span class="shrink-0 rounded-full bg-white/[0.05] px-3 py-1.5 text-[12px] font-semibold text-faint">
                                                нет
                                        </span>
                                {/if}
                        </div>

                        {#if hasLte}
                                <div class="mt-3 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                                        <p class="text-[11.5px] text-dim">Операторы</p>
                                        <div class="flex items-center gap-1.5">
                                                {#each providers as provider (provider.name)}
                                                        <span
                                                                class="flex size-[26px] shrink-0 items-center justify-center rounded-full text-[9.5px] font-bold ring-1 ring-white/15 {provider.class}"
                                                                title={provider.name}
                                                        >
                                                                {provider.letter}
                                                        </span>
                                                {/each}
                                                <button
                                                        type="button"
                                                        class="tap-sm flex size-[26px] shrink-0 items-center justify-center rounded-full bg-white/[0.09] text-lime ring-1 ring-white/10"
                                                        aria-label="Все поддерживаемые операторы"
                                                        onclick={(e) => {
                                                                e.stopPropagation();
                                                                onoperators?.();
                                                        }}
                                                        onkeydown={(e) => e.stopPropagation()}
                                                >
                                                        <AddBold class="size-[14px]" />
                                                </button>
                                        </div>
                                </div>
                        {/if}
                </div>
        </div>

        <!-- CUSTOM: собственная кнопка остаётся в карточке (весь тап и так открывает конструктор) -->
        {#if custom}
                <button
                        type="button"
                        class="accent-btn tap mt-3 flex w-full items-center justify-center gap-2 rounded-[20px] py-4 text-[15px] font-bold"
                        onclick={() => onbuy?.()}
                >
                        Собрать тариф
                </button>
        {/if}
</article>

<style>
        /* огромные цифры трафика: светлый лаймовый градиент (без тёмных тонов — правило проекта) */
        .gb-number {
                background: linear-gradient(180deg, #ffffff 0%, #e4fbcf 38%, #9fe870 100%);
                -webkit-background-clip: text;
                background-clip: text;
                color: transparent;
                padding-right: 0.04em; /* чтобы клип не срезал последнюю цифру */
        }

        /* картинка тарифа: объём за счёт мягкой тени, PNG без фона выглядит «парящим» */
        .tariff-art img {
                filter: drop-shadow(0 14px 22px rgba(0, 0, 0, 0.45)) drop-shadow(0 0 18px rgba(159, 232, 112, 0.18));
        }
</style>
