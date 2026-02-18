import type { RoundPlan } from '../core/RoundPlan';
import type { Wave } from '../core/Wave';
import type { CreatureId, StrengthenLevel } from '../core/types';

function createEmptyWaves(): Wave[] {
	const waves: Wave[] = [];
	for (let waveIndex = 1; waveIndex <= 4; waveIndex += 1) {
		waves.push({
			index: waveIndex,
			slots: [{ creatureId: null }, { creatureId: null }],
		});
	}
	return waves;
}

function assertWaveIndex(waveIndex: number): void {
	if (!Number.isFinite(waveIndex) || waveIndex < 1 || waveIndex > 4) {
		throw new Error(`Invalid waveIndex: ${waveIndex}`);
	}
}

function assertSlotIndex(slotIndex: number): asserts slotIndex is 0 | 1 {
	if (slotIndex !== 0 && slotIndex !== 1) {
		throw new Error(`Invalid slotIndex: ${slotIndex}`);
	}
}

export class PlanningPhaseController {
	public readonly playerSelectedCreatures: CreatureId[];
	public readonly playerCreatureStrengthenLevels: Record<
		CreatureId,
		StrengthenLevel
	>;
	public readonly opponentPlan: RoundPlan | null;

	private readonly waves: Wave[];

	constructor(args: {
		playerSelectedCreatures: CreatureId[];
		playerCreatureStrengthenLevels: Record<CreatureId, StrengthenLevel>;
		opponentPlan: RoundPlan | null;
	}) {
		this.playerSelectedCreatures = args.playerSelectedCreatures;
		this.playerCreatureStrengthenLevels = args.playerCreatureStrengthenLevels;
		this.opponentPlan = args.opponentPlan;
		this.waves = createEmptyWaves();
	}

	getGridState(): { waves: Wave[] } {
		return {
			waves: this.waves.map((w) => ({
				index: w.index,
				slots: [{ ...w.slots[0] }, { ...w.slots[1] }],
			})),
		};
	}

	assignCreatureToSlot(args: {
		waveIndex: number;
		slotIndex: 0 | 1;
		creatureId: CreatureId | null;
	}): void {
		assertWaveIndex(args.waveIndex);
		assertSlotIndex(args.slotIndex);

		if (args.creatureId === null) {
			this.waves[args.waveIndex - 1]!.slots[args.slotIndex] = {
				creatureId: null,
			};
			return;
		}

		if (!this.playerSelectedCreatures.includes(args.creatureId)) {
			throw new Error('Cannot place a creature you do not own');
		}

		// Enforce uniqueness: move the creature (clear any previous slot).
		for (const wave of this.waves) {
			for (let i = 0 as 0 | 1; i <= 1; i = (i + 1) as 0 | 1) {
				if (wave.slots[i].creatureId === args.creatureId) {
					wave.slots[i] = { creatureId: null };
				}
			}
		}

		this.waves[args.waveIndex - 1]!.slots[args.slotIndex] = {
			creatureId: args.creatureId,
		};
	}

	clearSlot(args: { waveIndex: number; slotIndex: 0 | 1 }): void {
		this.assignCreatureToSlot({ ...args, creatureId: null });
	}

	isPlanValid(): boolean {
		if (this.playerSelectedCreatures.length <= 0) return false;
		const wave1 = this.waves.find((w) => w.index === 1);
		if (!wave1) return false;
		return wave1.slots.some((s) => s.creatureId !== null);
	}

	buildRoundPlan(args: { roundIndex: number; ownerName: string }): RoundPlan {
		const { roundIndex, ownerName } = args;
		if (this.playerSelectedCreatures.length <= 0) {
			throw new Error('Cannot build a plan with no creatures');
		}
		if (!this.isPlanValid()) {
			throw new Error('Cannot build a plan: Wave 1 cannot be empty');
		}

		const creatureStrengthenLevels: Record<CreatureId, StrengthenLevel> = {};
		for (const id of this.playerSelectedCreatures) {
			creatureStrengthenLevels[id] =
				this.playerCreatureStrengthenLevels[id] ?? 0;
		}

		// Sanity-check: no unknown creatures in the grid.
		for (const wave of this.waves) {
			for (const slot of wave.slots) {
				if (!slot.creatureId) continue;
				if (!this.playerSelectedCreatures.includes(slot.creatureId)) {
					throw new Error('Plan contains a creature the player does not own');
				}
			}
		}

		return {
			roundIndex,
			ownerName,
			waves: this.getGridState().waves,
			creatureStrengthenLevels,
		};
	}
}
