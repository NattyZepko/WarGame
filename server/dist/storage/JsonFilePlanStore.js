"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JsonFilePlanStore = void 0;
const node_fs_1 = require("node:fs");
const node_path_1 = __importDefault(require("node:path"));
class JsonFilePlanStore {
    cache = new Map();
    getFilePath(roundIndex) {
        return node_path_1.default.join(process.cwd(), 'data', `round-plans-${roundIndex}.json`);
    }
    async readFile(roundIndex) {
        const cached = this.cache.get(roundIndex);
        if (cached)
            return cached;
        const filePath = this.getFilePath(roundIndex);
        const raw = await node_fs_1.promises.readFile(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        this.cache.set(roundIndex, parsed);
        return parsed;
    }
    async writeFile(roundIndex, data) {
        const filePath = this.getFilePath(roundIndex);
        const raw = JSON.stringify(data, null, 2);
        await node_fs_1.promises.writeFile(filePath, raw, 'utf-8');
        this.cache.set(roundIndex, data);
    }
    async appendPlan(plan) {
        const roundIndex = Number(plan.roundIndex);
        const file = await this.readFile(roundIndex);
        file.plans.push(plan);
        file.totalPlans = file.plans.length;
        await this.writeFile(roundIndex, file);
    }
    async getRandomOpponentPlan(roundIndex) {
        const file = await this.readFile(roundIndex);
        if (file.totalPlans <= 0 || file.plans.length === 0)
            return null;
        const index = Math.floor(Math.random() * file.plans.length);
        return file.plans[index] ?? null;
    }
}
exports.JsonFilePlanStore = JsonFilePlanStore;
