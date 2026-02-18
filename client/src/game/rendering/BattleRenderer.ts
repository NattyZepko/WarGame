import type { BattleState } from '../core/BattleSimulation';

export interface BattleRenderer {
	render(state: BattleState, ctx: CanvasRenderingContext2D): void;
}
