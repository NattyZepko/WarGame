import type { RoundPlanDTO } from './RoundPlanDTO';

export interface StoredRoundPlansFile {
	roundIndex: number;
	totalPlans: number;
	plans: RoundPlanDTO[];
}
