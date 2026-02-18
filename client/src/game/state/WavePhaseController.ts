import { BattleSimulation } from '../core/BattleSimulation';
import { GameConfig } from '../core/GameConfig';
import type { RoundPlan } from '../core/RoundPlan';
import type { CreatureId } from '../core/types';
import type { Wave } from '../core/Wave';
import type { CreatureRepository } from '../persistence/CreatureRepository';

function planHasAnyCreature(waves: Wave[]): boolean {
	return waves.some((w) => w.slots.some((s) => s.creatureId !== null));
}

function wave1HasAnyCreature(waves: Wave[]): boolean {
	const wave1 = waves.find((w) => w.index === 1);
	if (!wave1) return false;
	return wave1.slots.some((s) => s.creatureId !== null);
}

function assertPlanValidForBattle(plan: RoundPlan, label: string): void {
	if (!plan) {
		throw new Error(`${label} plan is missing`);
	}
	if (!Array.isArray(plan.waves) || plan.waves.length <= 0) {
		throw new Error(`${label} plan has no waves`);
	}
	if (!planHasAnyCreature(plan.waves)) {
		throw new Error(`${label} plan cannot be empty (all waves empty)`);
	}
	if (!wave1HasAnyCreature(plan.waves)) {
		throw new Error(`${label} plan is invalid: Wave 1 is empty`);
	}
}

export class WavePhaseController {
	private simulation: BattleSimulation | null = null;
	private lastStartArgs: {
		roundIndex: number;
		playerPlan: RoundPlan;
		opponentPlan: RoundPlan;
	} | null = null;

	constructor(private readonly creatureRepository: CreatureRepository) {}

	startWaveBattle(args: {
		roundIndex: number;
		playerPlan: RoundPlan;
		opponentPlan: RoundPlan;
	}): void {
		assertPlanValidForBattle(args.playerPlan, 'Player');
		assertPlanValidForBattle(args.opponentPlan, 'Opponent');
		this.lastStartArgs = args;

		const lookup = (id: CreatureId) => {
			const creature = this.creatureRepository.getById(id);
			if (!creature) {
				throw new Error(`Creature not found for id: ${id}`);
			}
			return creature;
		};

		const simulation = new BattleSimulation(
			args.playerPlan,
			args.opponentPlan,
			GameConfig,
			lookup,
		);
		this.simulation = simulation;

		const state = simulation.getState();
		console.log('[WavePhaseController] BattleSimulation created', {
			playerCreatures: state.playerCreatures.length,
			opponentCreatures: state.opponentCreatures.length,
		});
	}

	getLastStartArgs(): typeof this.lastStartArgs {
		return this.lastStartArgs;
	}

	getSimulation(): BattleSimulation | null {
		return this.simulation;
	}

	reset(): void {
		this.simulation = null;
		this.lastStartArgs = null;
	}
}
