import { useEffect, useRef } from 'react';

import { GameConfig } from '../game/core/GameConfig';

import type { BattleSimulation } from '../game/core/BattleSimulation';
import type { BattleRenderer } from '../game/rendering/BattleRenderer';

export function BattleFieldCanvas(props: {
	simulation: BattleSimulation | null;
	renderer: BattleRenderer;
	onWinner?: (winner: 'player' | 'opponent') => void;
}) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const reportedWinnerRef = useRef<'player' | 'opponent' | null>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		const simulation = props.simulation;
		const renderer = props.renderer;

		// New simulation => allow reporting winner again.
		reportedWinnerRef.current = null;

		if (!canvas || !simulation) {
			console.log('[BattleFieldCanvas] No canvas or simulation', {
				hasCanvas: Boolean(canvas),
				hasSimulation: Boolean(simulation),
			});
			return;
		}

		const ctx = canvas.getContext('2d');
		if (!ctx) {
			console.error('[BattleFieldCanvas] Failed to get 2D context');
			return;
		}

		const initialState = simulation.getState();
		if (initialState.winner) {
			console.log(
				'[BattleFieldCanvas] Winner already decided:',
				initialState.winner,
			);
			reportedWinnerRef.current = initialState.winner;
			props.onWinner?.(initialState.winner);
			renderer.render(initialState, ctx);
			return;
		}

		console.log('[BattleFieldCanvas] Starting render loop');
		let lastTime = performance.now();
		let frameId = 0;

		const loop = (now: number) => {
			const deltaSeconds = (now - lastTime) / 1000;
			lastTime = now;

			simulation.step(deltaSeconds);
			const state = simulation.getState();
			renderer.render(state, ctx);

			if (!state.winner) {
				frameId = requestAnimationFrame(loop);
			} else {
				console.log('[BattleFieldCanvas] Stopping loop, winner:', state.winner);
				if (reportedWinnerRef.current !== state.winner) {
					reportedWinnerRef.current = state.winner;
					props.onWinner?.(state.winner);
				}
			}
		};

		frameId = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(frameId);
	}, [props.onWinner, props.simulation, props.renderer]);

	return (
		<canvas
			ref={canvasRef}
			width={GameConfig.arenaWidth}
			height={GameConfig.arenaHeight}
			style={{
				width: '100%',
				height: 'auto',
				display: 'block',
				borderRadius: 12,
			}}
		/>
	);
}
