import type { CreatureId } from './types';

export interface WaveSlot {
	creatureId: CreatureId | null;
}

export interface Wave {
	index: number; // 1 to 4
	slots: [WaveSlot, WaveSlot];
}
