import {
	AttackSpeedCategory,
	BehaviorCategory,
	ElementType,
	MovementSpeedCategory,
} from './types';

import type { CreatureId, StrengthenLevel, Vector2 } from './types';

export interface CreatureBaseStats {
	id: CreatureId;
	name: string;
	behavior: BehaviorCategory;
	element: ElementType;
	attack: number;
	defense: number;
	maxHealth: number;
	attackSpeed: AttackSpeedCategory;
	movementSpeed: MovementSpeedCategory;
}

export class CreatureInstance {
	readonly id: CreatureId;
	readonly name: string;
	readonly behavior: BehaviorCategory;
	readonly element: ElementType;

	readonly baseAttack: number;
	readonly baseDefense: number;
	readonly baseMaxHealth: number;
	readonly baseAttackSpeed: AttackSpeedCategory;
	readonly baseMovementSpeed: MovementSpeedCategory;

	strengthenLevel: StrengthenLevel;

	currentHealth: number;
	position: Vector2;
	velocity: Vector2;
	lastAttackTime: number; // seconds since their last attack
	lastAoeCenter: Vector2 | null;
	isDead: boolean;
	deathTimeSeconds: number | null;
	isFading: boolean;
	fadeStartTime: number | null;

	constructor(base: CreatureBaseStats, strengthenLevel: StrengthenLevel) {
		this.id = base.id;
		this.name = base.name;
		this.behavior = base.behavior;
		this.element = base.element;

		this.baseAttack = base.attack;
		this.baseDefense = base.defense;
		this.baseMaxHealth = base.maxHealth;
		this.baseAttackSpeed = base.attackSpeed;
		this.baseMovementSpeed = base.movementSpeed;

		this.strengthenLevel = strengthenLevel;

		this.currentHealth = this.maxHealth;
		this.position = { x: 0, y: 0 };
		this.velocity = { x: 0, y: 0 };
		this.lastAttackTime = -Infinity;
		this.lastAoeCenter = null;
		this.isDead = false;
		this.deathTimeSeconds = null;
		this.isFading = false;
		this.fadeStartTime = null;
	}

	get maxHealth(): number {
		return this.baseMaxHealth + 12 * this.strengthenLevel;
	}

	get attack(): number {
		return this.baseAttack + this.strengthenLevel * 2;
	}

	get defense(): number {
		return this.baseDefense + this.strengthenLevel * 2;
	}

	get attackCooldownSeconds(): number {
		switch (this.baseAttackSpeed) {
			case AttackSpeedCategory.Slow:
				return 2.0;
			case AttackSpeedCategory.Medium:
				return 1.2;
			case AttackSpeedCategory.Fast:
				return 0.8;
			case AttackSpeedCategory.VeryFast:
				return 0.5;
			default:
				return 1.2;
		}
	}

	takeDamage(amount: number): void {
		if (this.isDead) return;
		this.currentHealth = Math.max(0, this.currentHealth - amount);
		if (this.currentHealth <= 0) {
			this.isDead = true;
			this.currentHealth = 0;
		}
	}

	startFade(startTime: number): void {
		if (!this.isFading) {
			this.isFading = true;
			this.fadeStartTime = startTime;
		}
	}
}
