import type { Wave } from './Wave';

import type { CreatureId, StrengthenLevel } from './types';

export interface RoundPlan {
	roundIndex: number; // 1 to 10
	ownerName: string; // player name who created the plan
	waves: Wave[]; // 4 waves
	creatureStrengthenLevels: Record<CreatureId, StrengthenLevel>;
}
