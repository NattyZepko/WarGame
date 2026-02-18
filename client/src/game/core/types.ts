export enum BehaviorCategory {
	Melee = 'melee',
	Ranged = 'ranged',
	Aoe = 'aoe',
}

export enum ElementType {
	Fire = 'fire',
	Water = 'water',
	Electric = 'electric',
	Earth = 'earth',
	Wind = 'wind',
	Ice = 'ice',
}

export enum AttackSpeedCategory {
	Slow = 'slow',
	Medium = 'medium',
	Fast = 'fast',
	VeryFast = 'very-fast',
}

export enum MovementSpeedCategory {
	Slow = 'slow',
	Medium = 'medium',
	Fast = 'fast',
	VeryFast = 'very-fast',
}

export type StrengthenLevel = 0 | 1 | 2;

export interface Vector2 {
	x: number;
	y: number;
}

export type CreatureId = string;
export type PlayerId = string;
