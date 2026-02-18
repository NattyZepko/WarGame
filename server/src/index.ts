import cors from 'cors';
import express from 'express';

import { plansRouter } from './plansRouter';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => {
	res.json({ ok: true });
});

app.use('/api/plans', plansRouter);

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => {
	// eslint-disable-next-line no-console
	console.log(`Plan server listening on http://localhost:${port}`);
});
