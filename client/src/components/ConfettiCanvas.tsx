import { useEffect, useRef } from 'react';

export interface ConfettiCanvasProps {
	active: boolean;
	className?: string;
}

type Particle = {
	x: number;
	y: number;
	vx: number;
	vy: number;
	size: number;
	rot: number;
	vrot: number;
	color: string;
	shape: 'rect' | 'circle';
};

const COLORS = [
	'#ff5b5b',
	'#4aa3ff',
	'#ffd84a',
	'#4be28a',
	'#a77bff',
	'#ffffff',
];

function rand(min: number, max: number): number {
	return min + Math.random() * (max - min);
}

export function ConfettiCanvas({ active, className }: ConfettiCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const rafRef = useRef<number | null>(null);
	const particlesRef = useRef<Particle[]>([]);

	useEffect(() => {
		if (!active) return;
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		let last = performance.now();

		const resize = () => {
			const rect = canvas.getBoundingClientRect();
			const dpr = Math.max(1, window.devicePixelRatio || 1);
			canvas.width = Math.max(1, Math.floor(rect.width * dpr));
			canvas.height = Math.max(1, Math.floor(rect.height * dpr));
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		};

		resize();
		const onResize = () => resize();
		window.addEventListener('resize', onResize);

		// Seed particles
		const rect = canvas.getBoundingClientRect();
		const count = Math.min(180, Math.max(90, Math.floor(rect.width / 6)));
		particlesRef.current = Array.from({ length: count }).map(() => ({
			x: rand(0, rect.width),
			y: rand(-rect.height, 0),
			vx: rand(-18, 18),
			vy: rand(55, 130),
			size: rand(4, 9),
			rot: rand(0, Math.PI * 2),
			vrot: rand(-4.5, 4.5),
			color: COLORS[Math.floor(rand(0, COLORS.length))]!,
			shape: Math.random() < 0.75 ? 'rect' : 'circle',
		}));

		const tick = (now: number) => {
			const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
			last = now;

			const bounds = canvas.getBoundingClientRect();
			ctx.clearRect(0, 0, bounds.width, bounds.height);

			for (const p of particlesRef.current) {
				p.vy += 35 * dt; // gravity
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				p.rot += p.vrot * dt;

				// wrap
				if (p.y > bounds.height + 20) {
					p.y = rand(-80, -10);
					p.x = rand(0, bounds.width);
					p.vy = rand(55, 130);
					p.vx = rand(-18, 18);
				}
				if (p.x < -30) p.x = bounds.width + 30;
				if (p.x > bounds.width + 30) p.x = -30;

				ctx.save();
				ctx.translate(p.x, p.y);
				ctx.rotate(p.rot);
				ctx.fillStyle = p.color;

				if (p.shape === 'circle') {
					ctx.beginPath();
					ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
					ctx.fill();
				} else {
					ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
				}
				ctx.restore();
			}

			rafRef.current = window.requestAnimationFrame(tick);
		};

		rafRef.current = window.requestAnimationFrame(tick);

		return () => {
			window.removeEventListener('resize', onResize);
			if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
			rafRef.current = null;
			particlesRef.current = [];
		};
	}, [active]);

	return <canvas ref={canvasRef} className={className} />;
}
