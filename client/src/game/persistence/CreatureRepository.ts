import grade1CreaturesJson from '../../data/grade1Creatures.json';
import grade2CreaturesJson from '../../data/grade2Creatures.json';
import grade3CreaturesJson from '../../data/grade3Creatures.json';

import { balanceCreatures } from '../balance/balanceCreatures';

import type { CreatureBaseStats } from '../core/Creature';
import type { CreatureId } from '../core/types';

export class CreatureRepository {
	private creaturesById: Map<CreatureId, CreatureBaseStats> = new Map();
	private loadPromise: Promise<void> | null = null;

	async load(): Promise<void> {
		if (this.loadPromise) return this.loadPromise;
		this.loadPromise = (async () => {
			if (this.creaturesById.size > 0) return;
			const all = [
				...(grade1CreaturesJson as CreatureBaseStats[]),
				...(grade2CreaturesJson as CreatureBaseStats[]),
				...(grade3CreaturesJson as CreatureBaseStats[]),
			];

			const balanced = balanceCreatures(all);
			for (const creature of balanced) {
				this.creaturesById.set(creature.id, creature);
			}
		})().catch((err) => {
			this.loadPromise = null;
			throw err;
		});

		return this.loadPromise;
	}

	getAll(): CreatureBaseStats[] {
		return Array.from(this.creaturesById.values());
	}

	getById(id: CreatureId): CreatureBaseStats | undefined {
		return this.creaturesById.get(id);
	}
}
