import { Router } from 'express';

import { JsonFilePlanStore } from './storage/JsonFilePlanStore';

export const plansRouter = Router();
const store = new JsonFilePlanStore();

plansRouter.get('/:roundIndex/random', async (req, res) => {
	const roundIndex = Number(req.params.roundIndex);
	if (!Number.isFinite(roundIndex) || roundIndex < 1 || roundIndex > 10) {
		res.status(400).json({ error: 'Invalid roundIndex' });
		return;
	}

	try {
		const plan = await store.getRandomOpponentPlan(roundIndex);
		res.json(plan);
	} catch (err) {
		res.status(500).json({ error: 'Failed to read plans' });
	}
});

plansRouter.post('/', async (req, res) => {
	try {
		const body = req.body as Record<string, unknown>;
		const roundIndex = Number(body.roundIndex);
		if (!Number.isFinite(roundIndex) || roundIndex < 1 || roundIndex > 10) {
			res.status(400).json({ error: 'Invalid roundIndex' });
			return;
		}
		await store.appendPlan(body);
		res.status(204).send();
	} catch (err) {
		res.status(500).json({ error: 'Failed to save plan' });
	}
});
