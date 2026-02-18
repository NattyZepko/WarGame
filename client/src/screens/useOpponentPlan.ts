import { useCallback, useEffect, useState } from 'react';

import type { RoundPlan } from '../game/core/RoundPlan';
import type { PlanRepository } from '../game/persistence/PlanRepository';

export type OpponentPlanStatus = 'loading' | 'ready' | 'error';

export interface OpponentPlanState {
	status: OpponentPlanStatus;
	data: RoundPlan | null;
	error: unknown;
	reload: () => void;
}

export function useOpponentPlan(
	roundIndex: number,
	planRepository: PlanRepository,
): OpponentPlanState {
	const [status, setStatus] = useState<OpponentPlanStatus>('loading');
	const [data, setData] = useState<RoundPlan | null>(null);
	const [error, setError] = useState<unknown>(null);
	const [reloadToken, setReloadToken] = useState(0);

	const reload = useCallback(() => {
		setReloadToken((x) => x + 1);
	}, []);

	useEffect(() => {
		let cancelled = false;
		setStatus('loading');
		setError(null);

		void (async () => {
			try {
				const plan = await planRepository.getRandomOpponentPlan(roundIndex);
				if (cancelled) return;
				setData(plan);
				setStatus('ready');
			} catch (e) {
				if (cancelled) return;
				setError(e);
				setStatus('error');
			}
		})();

		return () => {
			cancelled = true;
		};
	}, [planRepository, roundIndex, reloadToken]);

	return { status, data, error, reload };
}
