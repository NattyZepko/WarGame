import type { RoundPlan } from '../core/RoundPlan';

export interface PlanRepository {
	getRandomOpponentPlan(roundIndex: number): Promise<RoundPlan | null>;
	savePlayerPlan(plan: RoundPlan): Promise<void>;
}
