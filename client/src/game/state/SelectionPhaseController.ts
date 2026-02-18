import type { CreatureBaseStats } from '../core/Creature';
import type { CreatureId, StrengthenLevel } from '../core/types';
import type { CreatureRepository } from '../persistence/CreatureRepository';

export class SelectionPhaseController {
	private roundIndex: number | null = null;
	private picksMade = 0;
	private ownedCreatureIds: CreatureId[] = [];
	private strengthenLevels: Record<CreatureId, StrengthenLevel> = {};
	private currentChoices: CreatureId[] = [];

	constructor(private readonly creatureRepository: CreatureRepository) {}

	getAllCreatures(): CreatureBaseStats[] {
		return this.creatureRepository.getAll();
	}

	startSelectionForRound(roundIndex: number): void {
		this.startSelectionForRoundWithOwned({
			roundIndex,
			ownedCreatureIds: [],
			ownedCreatureStrengthenLevels: {},
		});
	}

	startSelectionForRoundWithOwned(args: {
		roundIndex: number;
		ownedCreatureIds: CreatureId[];
		ownedCreatureStrengthenLevels: Record<CreatureId, StrengthenLevel>;
	}): void {
		this.roundIndex = args.roundIndex;
		this.picksMade = 0;
		this.ownedCreatureIds = [...args.ownedCreatureIds];
		this.strengthenLevels = { ...args.ownedCreatureStrengthenLevels };
		this.currentChoices = this.rollChoices();
	}

	getRoundIndex(): number {
		return this.roundIndex ?? 1;
	}

	getPicksMade(): number {
		return this.picksMade;
	}

	isSelectionComplete(): boolean {
		return this.picksMade >= 4;
	}

	getOwnedCreatureIds(): CreatureId[] {
		return [...this.ownedCreatureIds];
	}

	getStrengthenLevels(): Record<CreatureId, StrengthenLevel> {
		return { ...this.strengthenLevels };
	}

	getCurrentChoices(): CreatureBaseStats[] {
		const all = this.creatureRepository.getAll();
		const byId = new Map(all.map((c) => [c.id, c] as const));
		return this.currentChoices
			.map((id) => byId.get(id))
			.filter((c): c is CreatureBaseStats => Boolean(c));
	}

	chooseCreature(creatureId: CreatureId): void {
		if (this.isSelectionComplete()) {
			throw new Error('Selection is already complete');
		}
		if (this.currentChoices.length === 0) {
			throw new Error('Selection has not been started');
		}
		if (!this.currentChoices.includes(creatureId)) {
			throw new Error('Chosen creature is not in current choices');
		}

		const existing = this.strengthenLevels[creatureId];
		if (existing !== undefined) {
			if (existing >= 2) {
				throw new Error('Creature is already strengthened twice');
			}
			this.strengthenLevels[creatureId] = (existing + 1) as StrengthenLevel;
		} else {
			this.ownedCreatureIds.push(creatureId);
			this.strengthenLevels[creatureId] = 0;
		}

		this.picksMade += 1;
		this.currentChoices = this.isSelectionComplete() ? [] : this.rollChoices();
	}

	private getCreatureGrade(id: CreatureId): 1 | 2 | 3 {
		if (id.startsWith('g3-')) return 3;
		if (id.startsWith('g2-')) return 2;
		return 1;
	}

	private getGrade2Chance(): number {
		const roundIndex = this.getRoundIndex();
		if (roundIndex < 3) return 0;
		return Math.min(1, 0.5 + 0.1 * this.picksMade);
	}

	private getGrade3Chance(): number {
		const roundIndex = this.getRoundIndex();
		if (roundIndex < 6) return 0;
		return Math.min(1, 0.5 + 0.1 * this.picksMade);
	}

	private getOwnedBiasChance(): number {
		// As rounds progress, show creatures the player already owns more often
		// (encouraging strengthening), while still offering 3 unique options.
		// Round 1: 15% owned bias, Round 5: 43%, Round 10: capped at 75%.
		const roundIndex = this.getRoundIndex();
		const raw = 0.15 + 0.07 * (roundIndex - 1);
		return Math.max(0, Math.min(0.75, raw));
	}

	private rollDesiredGrade(): 1 | 2 | 3 {
		const grade3Chance = this.getGrade3Chance();
		if (Math.random() < grade3Chance) return 3;

		const grade2Chance = this.getGrade2Chance();
		if (Math.random() < grade2Chance) return 2;

		return 1;
	}

	private pickRandomId(candidates: readonly CreatureId[]): CreatureId {
		return candidates[Math.floor(Math.random() * candidates.length)]!;
	}

	private rollChoices(): CreatureId[] {
		const disallowed = new Set<CreatureId>();
		for (const [id, level] of Object.entries(this.strengthenLevels)) {
			if (level >= 2) disallowed.add(id);
		}

		const eligible = this.creatureRepository
			.getAll()
			.map((c) => c.id)
			.filter((id) => !disallowed.has(id));
		if (eligible.length < 3) {
			throw new Error('Not enough eligible creatures to present choices');
		}

		const eligibleByGrade: Record<1 | 2 | 3, CreatureId[]> = {
			1: [],
			2: [],
			3: [],
		};
		for (const id of eligible) {
			eligibleByGrade[this.getCreatureGrade(id)].push(id);
		}

		const ownedSet = new Set(this.ownedCreatureIds);
		const ownedByGrade: Record<1 | 2 | 3, CreatureId[]> = {
			1: [],
			2: [],
			3: [],
		};
		for (const id of eligible) {
			if (!ownedSet.has(id)) continue;
			ownedByGrade[this.getCreatureGrade(id)].push(id);
		}

		const ownedBiasChance = this.getOwnedBiasChance();
		const picked = new Set<CreatureId>();
		const result: CreatureId[] = [];

		const notPicked = (ids: readonly CreatureId[]) =>
			ids.filter((id) => !picked.has(id));

		const tryPickFrom = (
			byGrade: Record<1 | 2 | 3, CreatureId[]>,
			grades: readonly (1 | 2 | 3)[],
		): CreatureId | null => {
			for (const grade of grades) {
				const candidates = notPicked(byGrade[grade]);
				if (candidates.length > 0) return this.pickRandomId(candidates);
			}
			return null;
		};

		while (result.length < 3) {
			const desired = this.rollDesiredGrade();
			const gradeOrder =
				desired === 3
					? ([3, 2, 1] as const)
					: desired === 2
						? ([2, 1] as const)
						: ([1, 2, 3] as const);

			const preferOwned = Math.random() < ownedBiasChance;
			const chosen = preferOwned
				? (tryPickFrom(ownedByGrade, gradeOrder) ??
					tryPickFrom(eligibleByGrade, gradeOrder))
				: tryPickFrom(eligibleByGrade, gradeOrder);

			if (!chosen) {
				throw new Error('Failed to roll creature choices');
			}
			picked.add(chosen);
			result.push(chosen);
		}

		return result;
	}
}
