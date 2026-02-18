import type { RoundPlan } from '../core/RoundPlan';

import type { RoundPlanDTO } from '../dto/RoundPlanDTO';
import { mapRoundPlanDtoToRoundPlan } from '../dto/roundPlanMapper';
import type { PlanRepository } from './PlanRepository';

export class HttpPlanRepository implements PlanRepository {
	constructor(private readonly baseUrl: string) {}

	async getRandomOpponentPlan(roundIndex: number): Promise<RoundPlan | null> {
		const res = await fetch(`${this.baseUrl}/api/plans/${roundIndex}/random`);
		if (res.status === 404) return null;
		if (!res.ok) throw new Error('Failed to load opponent plan');
		const raw = (await res.json()) as RoundPlanDTO | null;
		if (raw === null) return null;
		return mapRoundPlanDtoToRoundPlan(raw);
	}

	async savePlayerPlan(plan: RoundPlan): Promise<void> {
		const res = await fetch(`${this.baseUrl}/api/plans`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(plan),
		});
		if (!res.ok) throw new Error('Failed to save player plan');
	}
}
