<script lang="ts">
        /**
         * Пиксельный фон: сетка приглушённых квадратов, по которой от точки
         * клика (или из CUSTOM-конструктора) расходится светящаяся волна.
         * Canvas на весь экран, pointer-events: none — клики отдаёт layout.
         */

        import { pixels } from '$lib/stores/pixels.svelte';
        import { ui } from '$lib/stores/app.svelte';

        let canvas = $state<HTMLCanvasElement | null>(null);

        const CELL = 16;
        const GAP = 2;
        const SPEED = 0.42; // px/ms — скорость фронта волны
        const SIGMA = 58; // ширина «гребня»
        const LIFE = 2400; // ms жизни импульса

        let ctx: CanvasRenderingContext2D | null = null;
        let width = 0;
        let height = 0;
        let cols = 0;
        let rows = 0;
        let energy: Float32Array | null = null;
        let dpr = 1;
        let raf = 0;
        let lastAmbient = 0;
        const snowflakes = Array.from({ length: 100 }, () => ({
                x: Math.random(),
                y: Math.random(),
                radius: 0.8 + Math.random() * 1.1,
                speed: 10 + Math.random() * 18,
                drift: (Math.random() - 0.5) * 7,
                phase: Math.random() * Math.PI * 2,
        }));
        let lastSnowFrame = 0;

        /** Детерминированный «шум» яркости пикселя — красивая рябь решётки. */
        function noise(col: number, row: number): number {
                let h = Math.imul(col + 11, 374761393) ^ Math.imul(row + 19, 668265263);
                h = Math.imul(h ^ (h >>> 13), 1274126177);
                return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
        }

        function resize(): void {
                if (!canvas) return;
                dpr = Math.min(2, window.devicePixelRatio || 1);
                width = window.innerWidth;
                height = window.innerHeight;
                canvas.width = Math.round(width * dpr);
                canvas.height = Math.round(height * dpr);
                canvas.style.width = `${width}px`;
                canvas.style.height = `${height}px`;
                ctx = canvas.getContext('2d');
                ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
                cols = Math.ceil(width / CELL) + 1;
                rows = Math.ceil(height / CELL) + 1;
                energy = new Float32Array(cols * rows);
        }

        function draw(now: number): void {
                if (!ctx || !energy) return;

                // гасим энергию и подмешиваем «живую» рябь
                for (let i = 0; i < energy.length; i++) energy[i] *= 0.925;

                // фоновое мерцание: пара случайных пикселей слегка «дышит»
                if (now - lastAmbient > 420 && cols > 0 && rows > 0) {
                        lastAmbient = now;
                        for (let k = 0; k < 2; k++) {
                                const c = Math.floor(Math.random() * cols);
                                const r = Math.floor(Math.random() * rows);
                                const i = r * cols + c;
                                if (energy[i] < 0.05) energy[i] = 0.1 + Math.random() * 0.1;
                        }
                }

                // волны-импульсы
                for (const imp of pixels.impulses) {
                        const age = now - imp.t0;
                        const radius = age * SPEED;
                        const fade = imp.strength * Math.max(0, 1 - age / LIFE);
                        const c0 = Math.max(0, Math.floor((imp.x - radius - SIGMA * 2) / CELL));
                        const c1 = Math.min(cols - 1, Math.ceil((imp.x + radius + SIGMA * 2) / CELL));
                        const r0 = Math.max(0, Math.floor((imp.y - radius - SIGMA * 2) / CELL));
                        const r1 = Math.min(rows - 1, Math.ceil((imp.y + radius + SIGMA * 2) / CELL));
                        for (let row = r0; row <= r1; row++) {
                                for (let col = c0; col <= c1; col++) {
                                        const dx = col * CELL + CELL / 2 - imp.x;
                                        const dy = row * CELL + CELL / 2 - imp.y;
                                        const dist = Math.sqrt(dx * dx + dy * dy);
                                        const wave = Math.exp(-((dist - radius) ** 2) / (2 * SIGMA * SIGMA));
                                        const e = wave * fade;
                                        const i = row * cols + col;
                                        if (e > energy[i]) energy[i] = Math.min(1, e);
                                }
                        }
                }

                // очистка потухших импульсов
                for (let i = pixels.impulses.length - 1; i >= 0; i--) {
                        if (now - pixels.impulses[i].t0 > LIFE) pixels.impulses.splice(i, 1);
                }

                // отрисовка решётки
                ctx.clearRect(0, 0, width, height);
                const size = CELL - GAP;
                for (let row = 0; row < rows; row++) {
                        const y = row * CELL + GAP / 2;
                        for (let col = 0; col < cols; col++) {
                                const i = row * cols + col;
                                const n = noise(col, row);
                                const e = energy[i];
                                const x = col * CELL + GAP / 2;

                                // база: почти чёрный пиксель с лёгкой зелёной рябью
                                const br = 10 + n * 6;
                                const bg = 12 + n * 9;
                                const bb = 9 + n * 6;

                                if (e < 0.015) {
                                        ctx.fillStyle = `rgb(${br | 0},${bg | 0},${bb | 0})`;
                                        ctx.fillRect(x, y, size, size);
                                        continue;
                                }

                                // вспышка: тянем цвет к лайму, в пике — к белому
                                const r = Math.min(255, br + (159 - br) * e + (e > 0.8 ? (e - 0.8) * 380 : 0));
                                const g = Math.min(255, bg + (232 - bg) * e + (e > 0.8 ? (e - 0.8) * 260 : 0));
                                const b = Math.min(255, bb + (112 - bb) * e + (e > 0.8 ? (e - 0.8) * 200 : 0));
                                ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
                                ctx.fillRect(x, y, size, size);
                        }
                }

                // Мелкий снег остаётся в слое фона, под карточками и остальным интерфейсом.
                const delta = lastSnowFrame ? Math.min((now - lastSnowFrame) / 1000, 0.05) : 0;
                lastSnowFrame = now;
                for (const flake of snowflakes) {
                        flake.y += (flake.speed * delta) / height;
                        flake.x += (flake.drift * delta) / width;
                        if (flake.y > 1.02) {
                                flake.y = -0.02;
                                flake.x = Math.random();
                        }
                        if (flake.x < -0.02) flake.x = 1.02;
                        if (flake.x > 1.02) flake.x = -0.02;
                        const shimmer = 0.28 + (Math.sin(now / 900 + flake.phase) + 1) * 0.12;
                        ctx.beginPath();
                        ctx.arc(flake.x * width, flake.y * height, flake.radius, 0, Math.PI * 2);
                        ctx.fillStyle = `rgba(235, 246, 232, ${shimmer})`;
                        ctx.fill();
                }

                raf = requestAnimationFrame(draw);
        }

        $effect(() => {
                resize();
                window.addEventListener('resize', resize);
                raf = requestAnimationFrame(draw);
                return () => {
                        window.removeEventListener('resize', resize);
                        cancelAnimationFrame(raf);
                };
        });

        /* iOS-динамика шторки: фон тоже уходит вглубь */
        const depthStyle = $derived(
                ui.sheetOpen
                        ? 'transform: scale(0.93); filter: blur(10px) brightness(0.72);'
                        : 'transform: scale(1); filter: blur(0px) brightness(1);',
        );
</script>

<canvas
        bind:this={canvas}
        class="pointer-events-none fixed inset-0 z-0 transition-[transform,filter] duration-[520ms] ease-ios"
        style={depthStyle}
        aria-hidden="true"
></canvas>
