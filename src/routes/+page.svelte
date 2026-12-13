<script lang="ts">
	import { onMount } from 'svelte';
	import { endpoints, step, type Point } from '#lib/walk.ts';

	let canvas: HTMLCanvasElement;

	const STEPS_PER_SECOND = 24;
	// Muted dark greens into navies and deep blues: [start colour, colour at the target] as RGB.
	type RGB = [number, number, number];
	const GRADIENTS: [RGB, RGB][] = [
		[
			[46, 107, 74],
			[36, 66, 110]
		], // forest -> navy
		[
			[58, 99, 64],
			[31, 79, 112]
		], // moss -> deep blue
		[
			[34, 94, 88],
			[44, 58, 104]
		], // deep teal -> slate navy
		[
			[40, 82, 60],
			[50, 86, 128]
		], // pine -> steel blue
		[
			[44, 92, 62],
			[30, 60, 100]
		], // hunter -> midnight blue
		[
			[96, 126, 100],
			[56, 88, 124]
		], // sage -> slate blue
		[
			[78, 98, 52],
			[34, 84, 96]
		], // olive-green -> petrol
		[
			[30, 84, 82],
			[28, 52, 96]
		], // dark teal -> ink blue
		[
			[52, 110, 80],
			[44, 98, 128]
		], // forest -> steel blue
		[
			[30, 70, 52],
			[40, 70, 110]
		], // deep pine -> navy
		[
			[70, 104, 76],
			[36, 74, 104]
		], // moss -> petrol blue
		[
			[40, 98, 98],
			[60, 90, 140]
		] // teal -> slate blue
	];
	const mix = (a: RGB, b: RGB, t: number) =>
		`rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')})`;

	const PAUSE_MS = 2000; // how long a finished walk stays before the next one replaces it

	onMount(() => {
		const ctx = canvas.getContext('2d')!;
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		// Everything is in device pixels, so lines snap to the physical pixel grid at any zoom.
		let w = 0,
			h = 0,
			cell = 0,
			lineWidth = 0,
			ox = 0,
			oy = 0,
			cols = 0,
			rows = 0,
			path: Point[] = [],
			to: Point = { x: 0, y: 0 },
			gradient = GRADIENTS[0],
			last = 0,
			doneAt = 0,
			frame = 0;

		const GOLD = '#ffd700';
		const px = (q: Point) => [ox + q.x * cell, oy + q.y * cell] as const;
		const here = () => path[path.length - 1];
		const arrived = () => here().x === to.x && here().y === to.y;

		// Each segment is a whole-pixel rectangle, not a stroke: strokes antialias their edges,
		// caps and turn-backs differently at fractional zoom, which makes the line look uneven.
		function draw() {
			ctx.clearRect(0, 0, w, h);
			const dist = (q: Point) => Math.abs(q.x - to.x) + Math.abs(q.y - to.y);
			const total = dist(path[0]) || 1;
			const lo = Math.floor(lineWidth / 2);
			for (let i = 1; i < path.length; i++) {
				const [ax, ay] = px(path[i - 1]);
				const [bx, by] = px(path[i]);
				// Shade by how close this step is to the target (wandering back past the start stays at 0).
				ctx.fillStyle = mix(...gradient, Math.max(0, 1 - dist(path[i]) / total));
				ctx.fillRect(
					Math.min(ax, bx) - lo,
					Math.min(ay, by) - lo,
					Math.abs(ax - bx) + lineWidth,
					Math.abs(ay - by) + lineWidth
				);
			}

			// Gold blob marks the start, gold X the finish.
			const r = cell * 0.15;
			const [sx, sy] = px(path[0]);
			const [fx, fy] = px(to);
			ctx.lineWidth = lineWidth;
			ctx.fillStyle = ctx.strokeStyle = GOLD;
			ctx.beginPath();
			ctx.arc(sx, sy, r, 0, Math.PI * 2);
			ctx.fill();
			ctx.beginPath();
			ctx.moveTo(fx - r, fy - r);
			ctx.lineTo(fx + r, fy + r);
			ctx.moveTo(fx + r, fy - r);
			ctx.lineTo(fx - r, fy + r);
			ctx.stroke();
		}

		function start() {
			const [from, target] = endpoints(cols + 1, rows + 1);
			path = [from];
			to = target;
			gradient = GRADIENTS[Math.floor(Math.random() * GRADIENTS.length)];
			doneAt = 0;
		}

		const advance = () => path.push(step(here(), to, cols + 1, rows + 1));

		function resize(width: number, height: number) {
			const dpr = devicePixelRatio || 1;
			w = canvas.width = width;
			h = canvas.height = height;
			lineWidth = Math.max(1, Math.round(2 * dpr));
			cell = 2 * Math.max(2, Math.round(Math.min(w, h) / 240));
			cols = Math.floor(w / cell);
			rows = Math.floor(h / cell);
			ox = Math.floor((w - cols * cell) / 2);
			oy = Math.floor((h - rows * cell) / 2);
			start();
			if (reduced) while (!arrived()) advance();
			draw();
		}

		function tick(now: number) {
			if (!path.length) return void (frame = requestAnimationFrame(tick)); // not sized yet
			if (arrived()) {
				doneAt ||= now;
				if (now - doneAt > PAUSE_MS) {
					start();
					draw();
				}
			} else if (now - last >= 1000 / STEPS_PER_SECOND) {
				last = now;
				advance();
				draw();
			}
			frame = requestAnimationFrame(tick);
		}

		// device-pixel-content-box gives the canvas's exact physical size, so it is never rescaled.
		// Safari lacks it; there we round the CSS size times the pixel ratio instead.
		const ro = new ResizeObserver(([entry]) => {
			const box = entry.devicePixelContentBoxSize?.[0];
			const dpr = devicePixelRatio || 1;
			const width = Math.round(entry.contentRect.width * dpr);
			const height = Math.round(entry.contentRect.height * dpr);
			// Some emulated/zoomed environments report CSS pixels here; only trust it when it agrees.
			const exact =
				box && Math.abs(box.inlineSize - width) <= 1 && Math.abs(box.blockSize - height) <= 1;
			resize(exact ? box.inlineSize : width, exact ? box.blockSize : height);
		});
		try {
			ro.observe(canvas, { box: 'device-pixel-content-box' });
		} catch {
			ro.observe(canvas);
		}
		if (!reduced) frame = requestAnimationFrame(tick);
		return () => {
			cancelAnimationFrame(frame);
			ro.disconnect();
		};
	});
</script>

<svelte:head><title>Blake West</title></svelte:head>

<main class="fixed inset-0 bg-[rgb(10_10_15)]">
	<canvas bind:this={canvas} class="absolute inset-0 h-full w-full" aria-hidden="true"></canvas>
	<h1
		class="pointer-events-none absolute inset-0 grid place-items-center font-mono text-4xl tracking-tight text-white/90 sm:text-6xl"
	>
		Blake West
	</h1>
</main>
