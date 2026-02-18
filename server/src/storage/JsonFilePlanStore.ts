import { promises as fs } from 'node:fs';
import path from 'node:path';

export interface StoredRoundPlansFile {
	roundIndex: number;
	totalPlans: number;
	plans: Record<string, unknown>[];
}

export class JsonFilePlanStore {
	private cache: Map<number, StoredRoundPlansFile> = new Map();

	private getFilePath(roundIndex: number) {
		return path.join(process.cwd(), 'data', `round-plans-${roundIndex}.json`);
	}

	async readFile(roundIndex: number): Promise<StoredRoundPlansFile> {
		const cached = this.cache.get(roundIndex);
		if (cached) return cached;

		const filePath = this.getFilePath(roundIndex);
		const raw = await fs.readFile(filePath, 'utf-8');
		const parsed = JSON.parse(raw) as StoredRoundPlansFile;
		this.cache.set(roundIndex, parsed);
		return parsed;
	}

	async writeFile(
		roundIndex: number,
		data: StoredRoundPlansFile,
	): Promise<void> {
		const filePath = this.getFilePath(roundIndex);
		const raw = JSON.stringify(data, null, 2);
		await fs.writeFile(filePath, raw, 'utf-8');
		this.cache.set(roundIndex, data);
	}

	async appendPlan(plan: Record<string, unknown>): Promise<void> {
		const roundIndex = Number(plan.roundIndex);
		const file = await this.readFile(roundIndex);
		file.plans.push(plan);
		file.totalPlans = file.plans.length;
		await this.writeFile(roundIndex, file);
	}

	async getRandomOpponentPlan(
		roundIndex: number,
	): Promise<Record<string, unknown> | null> {
		const file = await this.readFile(roundIndex);
		if (file.totalPlans <= 0 || file.plans.length === 0) return null;
		const index = Math.floor(Math.random() * file.plans.length);
		return file.plans[index] ?? null;
	}
}
