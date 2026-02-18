import type { CreatureId, StrengthenLevel } from '../core/types';
import type { Wave } from '../core/Wave';

export interface RoundPlanDTO {
	ownerName: string;
	roundIndex: number;
	waves: Wave[];
	creatureStrengthenLevels: Record<CreatureId, StrengthenLevel>;
}
