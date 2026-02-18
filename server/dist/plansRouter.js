"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.plansRouter = void 0;
const express_1 = require("express");
const JsonFilePlanStore_1 = require("./storage/JsonFilePlanStore");
exports.plansRouter = (0, express_1.Router)();
const store = new JsonFilePlanStore_1.JsonFilePlanStore();
exports.plansRouter.get('/:roundIndex/random', async (req, res) => {
    const roundIndex = Number(req.params.roundIndex);
    if (!Number.isFinite(roundIndex) || roundIndex < 1 || roundIndex > 10) {
        res.status(400).json({ error: 'Invalid roundIndex' });
        return;
    }
    try {
        const plan = await store.getRandomOpponentPlan(roundIndex);
        res.json(plan);
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to read plans' });
    }
});
exports.plansRouter.post('/', async (req, res) => {
    try {
        const body = req.body;
        const roundIndex = Number(body.roundIndex);
        if (!Number.isFinite(roundIndex) || roundIndex < 1 || roundIndex > 10) {
            res.status(400).json({ error: 'Invalid roundIndex' });
            return;
        }
        await store.appendPlan(body);
        res.status(204).send();
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to save plan' });
    }
});
