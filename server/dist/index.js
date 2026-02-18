"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const plansRouter_1 = require("./plansRouter");
const app = (0, express_1.default)();
app.use((0, cors_1.default)());
app.use(express_1.default.json({ limit: '1mb' }));
app.get('/health', (_req, res) => {
    res.json({ ok: true });
});
app.use('/api/plans', plansRouter_1.plansRouter);
const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`Plan server listening on http://localhost:${port}`);
});
