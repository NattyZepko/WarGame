import type { RoundPlan } from '../core/RoundPlan';
import type { Wave } from '../core/Wave';

import type { RoundPlanDTO } from './RoundPlanDTO';

function normalizeWaves(waves: Wave[] | undefined): Wave[] {
	const safe = Array.isArray(waves) ? waves : [];
	const byIndex = new Map<number, Wave>();
	for (const w of safe) byIndex.set(w.index, w);

	const result: Wave[] = [];
	for (let i = 1; i <= 4; i += 1) {
		const wave = byIndex.get(i);
		if (wave) {
			result.push(wave);
		} else {
			result.push({
				index: i,
				slots: [{ creatureId: null }, { creatureId: null }],
			});
		}
	}
	return result;
}

export function mapRoundPlanDtoToRoundPlan(dto: RoundPlanDTO): RoundPlan {
	return {
		roundIndex: dto.roundIndex,
		ownerName: dto.ownerName,
		waves: normalizeWaves(dto.waves),
		creatureStrengthenLevels: dto.creatureStrengthenLevels ?? {},
	};
}
