<script lang="ts">
        import { haptic } from '$lib/telegram';

        let {
                options,
                labels,
                value = $bindable(),
                sizeClass = 'h-8 text-[12.5px]',
        }: {
                options: string[];
                labels: string[];
                value: string;
                sizeClass?: string;
        } = $props();

        const idx = $derived(Math.max(0, options.indexOf(value)));
        const segWidth = $derived(`calc(${100 / options.length}% - 4px)`);
        const segLeft = $derived(`calc(${(100 / options.length) * idx}% + 2px)`);
</script>

<div
        class="relative flex w-full min-w-0 rounded-full bg-raised p-0.5 ring-1 ring-white/[0.05] ring-inset {sizeClass}"
>
        <div
                class="accent-pill absolute inset-y-0.5 rounded-full transition-all duration-300 ease-ios"
                style:width={segWidth}
                style:left={segLeft}
        ></div>
        {#each options as option, i (option)}
                <button
                        type="button"
                        class="relative z-10 flex min-w-0 flex-1 items-center justify-center rounded-full px-0.5 text-center font-semibold whitespace-nowrap transition-colors duration-200 {i === idx
                                ? 'text-white'
                                : 'text-dim hover:text-fog'}"
                        onclick={() => {
                                if (option !== value) haptic('light');
                                value = option;
                        }}
                >
                        {labels[i]}
                </button>
        {/each}
</div>
