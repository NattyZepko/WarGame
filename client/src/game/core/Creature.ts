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
	private readonly grade: 1 | 2 | 3;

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

		this.grade = base.id.startsWith('g3-')
			? 3
			: base.id.startsWith('g2-')
				? 2
				: 1;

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

	private getStrengthenMultiplier(): number {
		// Grade scaling: grade 1 baseline, grade 2 stronger, grade 3 even stronger.
		if (this.grade === 2) return 1.5;
		if (this.grade === 3) return 2.0;
		return 1.0;
	}

	get maxHealth(): number {
		const mult = this.getStrengthenMultiplier();
		const perLevel = Math.round(12 * mult);
		return this.baseMaxHealth + perLevel * this.strengthenLevel;
	}

	get attack(): number {
		const mult = this.getStrengthenMultiplier();
		const perLevel = Math.round(2 * mult);
		return this.baseAttack + perLevel * this.strengthenLevel;
	}

	get defense(): number {
		const mult = this.getStrengthenMultiplier();
		const perLevel = Math.round(2 * mult);
		return this.baseDefense + perLevel * this.strengthenLevel;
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
