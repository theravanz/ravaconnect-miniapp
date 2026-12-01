<script lang="ts">
        /**
         * Дискретный ползунок с фиксированными стопами (50 / 100 / 250 …).
         * Деления — тёмные риски поверх заливки; на максимуме трек
         * переливается светлым градиентом, без покачиваний.
         */

        import { haptic } from '$lib/telegram';

        let {
                label,
                valueText,
                steps,
                value = $bindable(),
                shimmer = false,
                sparseLabels = false,
        }: {
                label: string;
                /** Подпись справа (текущее значение). */
                valueText: string;
                steps: { label: string }[];
                value: number;
                shimmer?: boolean;
                /** Показывать подписи не всех стопов (для длинных ползунков). */
                sparseLabels?: boolean;
        } = $props();

        let track = $state<HTMLDivElement | null>(null);
        let dragging = $state(false);

        const pct = $derived(steps.length > 1 ? (value / (steps.length - 1)) * 100 : 100);

        function labelVisible(index: number): boolean {
                if (!sparseLabels) return true;
                const last = steps.length - 1;
                return index === 0 || index === last || index % 5 === 4;
        }

        function indexFromEvent(event: PointerEvent): number {
                if (!track) return value;
                const rect = track.getBoundingClientRect();
                const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
                return Math.round(ratio * (steps.length - 1));
        }

        function down(event: PointerEvent): void {
                dragging = true;
                (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
                const idx = indexFromEvent(event);
                if (idx !== value) {
                        value = idx;
                        haptic('light');
                }
        }

        function move(event: PointerEvent): void {
                if (!dragging) return;
                const idx = indexFromEvent(event);
                if (idx !== value) {
                        value = idx;
                        haptic('light');
                }
        }

        function up(): void {
                dragging = false;
        }
</script>

<div data-no-impulse>
        <div class="flex items-baseline justify-between gap-3">
                <p class="text-[13px] font-medium text-dim">{label}</p>
                <p
                        class="font-display text-[14px] font-semibold {shimmer
                                ? 'shimmer-text animate-glow'
                                : 'text-lime'}"
                >
                        {valueText}
                </p>
        </div>

        <!-- трек -->
        <div
                bind:this={track}
                class="relative mt-2.5 h-7 touch-none select-none"
                onpointerdown={down}
                onpointermove={move}
                onpointerup={up}
                onpointercancel={up}
                role="slider"
                tabindex="0"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={steps.length - 1}
                aria-valuenow={value}
                aria-valuetext={steps[value]?.label}
                onkeydown={(e) => {
                        if (e.key === 'ArrowLeft' && value > 0) {
                                value--;
                                haptic('light');
                        }
                        if (e.key === 'ArrowRight' && value < steps.length - 1) {
                                value++;
                                haptic('light');
                        }
                }}
        >
                <div class="absolute top-1/2 h-1.5 w-full -translate-y-1/2 overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                                class="h-full rounded-full {shimmer
                                        ? 'shimmer-fill'
                                        : 'bg-gradient-to-r from-lime/55 to-lime'}"
                                style:width="{pct}%"
                        ></div>
                </div>

                <!-- стопы: тёмные деления, видны и на лаймовой заливке, и на треке -->
                {#each steps as step, i (step.label)}
                        <span
                                class="absolute top-1/2 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-night/75"
                                style:left="{(i / (steps.length - 1)) * 100}%"
                        ></span>
                {/each}

                <!-- бегунок -->
                <span
                        class="absolute top-1/2 size-[24px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_16px_rgba(159,232,112,0.6),0_2px_8px_rgba(0,0,0,0.45)] ring-2 ring-lime transition-transform duration-150 {dragging
                                ? 'scale-110'
                                : ''}"
                        style:left="{pct}%"
                ></span>
        </div>

        <!-- подписи стопов -->
        <div
                class="mt-1 flex justify-between px-0.5 text-[10px] leading-none font-medium {shimmer
                        ? 'text-lime-bright/90'
                        : 'text-faint'}"
        >
                {#each steps as step, i (step.label)}
                        <span
                                class="text-center {i === value ? (shimmer ? 'text-lime-bright' : 'text-lime') : ''}"
                                class:invisible={!labelVisible(i)}
                        >
                                {step.label}
                        </span>
                {/each}
        </div>
</div>
