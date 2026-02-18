import { CreatureRepository } from '../persistence/CreatureRepository';
import { HttpPlanRepository } from '../persistence/HttpPlanRepository';
import { GameStateMachine } from '../state/GameStateMachine';

import type { PlanRepository } from '../persistence/PlanRepository';

export interface GameServices {
	creatureRepository: CreatureRepository;
	planRepository: PlanRepository;
	gameStateMachine: GameStateMachine;
}

export function createGameServices(args?: {
	apiBaseUrl?: string;
}): GameServices {
	const baseUrl =
		args?.apiBaseUrl ??
		import.meta.env.VITE_API_BASE_URL ??
		'http://localhost:3001';

	return {
		creatureRepository: new CreatureRepository(),
		planRepository: new HttpPlanRepository(baseUrl),
		gameStateMachine: new GameStateMachine(),
	};
}
