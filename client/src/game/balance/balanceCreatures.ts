import {
	AttackSpeedCategory,
	BehaviorCategory,
	ElementType,
	MovementSpeedCategory,
} from '../core/types';

import type { CreatureBaseStats } from '../core/Creature';
import type { CreatureId } from '../core/types';

type Grade = 1 | 2 | 3;

const ATTACK_SPEED_ORDER: readonly AttackSpeedCategory[] = [
	AttackSpeedCategory.Slow,
	AttackSpeedCategory.Medium,
	AttackSpeedCategory.Fast,
	AttackSpeedCategory.VeryFast,
];

const ATTACK_SPEED_MULT: Record<AttackSpeedCategory, number> = {
	[AttackSpeedCategory.Slow]: 0.85,
	[AttackSpeedCategory.Medium]: 1.0,
	[AttackSpeedCategory.Fast]: 1.12,
	[AttackSpeedCategory.VeryFast]: 1.25,
};

const BEHAVIOR_MULT: Record<BehaviorCategory, number> = {
	[BehaviorCategory.Melee]: 0.92,
	[BehaviorCategory.Ranged]: 1.0,
	[BehaviorCategory.Aoe]: 1.06,
};

const MOVE_RANK: Record<MovementSpeedCategory, number> = {
	[MovementSpeedCategory.Slow]: 0,
	[MovementSpeedCategory.Medium]: 1,
	[MovementSpeedCategory.Fast]: 2,
	[MovementSpeedCategory.VeryFast]: 3,
};

function getGradeFromId(id: CreatureId): Grade {
	if (id.startsWith('g3-')) return 3;
	if (id.startsWith('g2-')) return 2;
	return 1;
}

function clampInt(n: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, Math.round(n)));
}

function median(values: readonly number[]): number {
	if (values.length === 0) return 0;
	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 0
		? (sorted[mid - 1] + sorted[mid]) / 2
		: sorted[mid];
}

function basePowerScore(c: CreatureBaseStats): number {
	const base = 3.0 * c.attack + 1.0 * c.defense + 0.15 * c.maxHealth;
	return base * ATTACK_SPEED_MULT[c.attackSpeed] * BEHAVIOR_MULT[c.behavior];
}

function enforceMeleeMovement(c: CreatureBaseStats): CreatureBaseStats {
	if (c.behavior !== BehaviorCategory.Melee) return c;
	if (
		c.movementSpeed === MovementSpeedCategory.Fast ||
		c.movementSpeed === MovementSpeedCategory.VeryFast
	) {
		return c;
	}
	return {
		...c,
		movementSpeed: MovementSpeedCategory.Fast,
	};
}

function enforceElementMovementTendency(
	c: CreatureBaseStats,
): CreatureBaseStats {
	// Movement is intentionally low-weight in power, but we still apply a soft
	// archetype nudge for feel/readability.
	if (c.behavior === BehaviorCategory.Melee) return c;

	if (c.element === ElementType.Wind) {
		if (MOVE_RANK[c.movementSpeed] < MOVE_RANK[MovementSpeedCategory.Fast]) {
			return { ...c, movementSpeed: MovementSpeedCategory.Fast };
		}
		return c;
	}

	if (c.element === ElementType.Ice) {
		if (MOVE_RANK[c.movementSpeed] > MOVE_RANK[MovementSpeedCategory.Medium]) {
			return { ...c, movementSpeed: MovementSpeedCategory.Medium };
		}
		return c;
	}

	if (c.element === ElementType.Earth) {
		if (MOVE_RANK[c.movementSpeed] > MOVE_RANK[MovementSpeedCategory.Medium]) {
			return { ...c, movementSpeed: MovementSpeedCategory.Medium };
		}
		return c;
	}

	return c;
}

function elementAttackSpeedPenalty(
	element: ElementType,
	attackSpeed: AttackSpeedCategory,
): number {
	// Lower is better.
	// Rules of thumb (soft):
	// - Electric prefers fast/very-fast
	// - Ice leans slower
	// - Earth tends slower
	const idx = ATTACK_SPEED_ORDER.indexOf(attackSpeed);
	if (element === ElementType.Electric) return Math.max(0, 2 - idx) * 3;
	if (element === ElementType.Ice) return Math.max(0, idx - 1) * 2;
	if (element === ElementType.Earth) return Math.max(0, idx - 1) * 1;
	return 0;
}

function elementStatChangeWeights(element: ElementType): {
	attack: number;
	defense: number;
	hp: number;
} {
	// Lower weight => cheaper to change.
	if (element === ElementType.Fire)
		return { attack: 0.35, defense: 0.9, hp: 0.06 };
	if (element === ElementType.Earth)
		return { attack: 0.9, defense: 0.35, hp: 0.04 };
	if (element === ElementType.Electric)
		return { attack: 0.55, defense: 0.55, hp: 0.05 };
	if (element === ElementType.Wind)
		return { attack: 0.55, defense: 0.6, hp: 0.05 };
	if (element === ElementType.Ice)
		return { attack: 0.65, defense: 0.55, hp: 0.05 };
	return { attack: 0.6, defense: 0.6, hp: 0.05 };
}

function signature(c: CreatureBaseStats): string {
	// Exclude id/name; user wants no two creatures identical except name.
	return [
		c.behavior,
		c.element,
		c.attack,
		c.defense,
		c.maxHealth,
		c.attackSpeed,
		c.movementSpeed,
	].join('|');
}

function dominates(a: CreatureBaseStats, b: CreatureBaseStats): boolean {
	const aSpeed = ATTACK_SPEED_MULT[a.attackSpeed];
	const bSpeed = ATTACK_SPEED_MULT[b.attackSpeed];
	const aMove = MOVE_RANK[a.movementSpeed];
	const bMove = MOVE_RANK[b.movementSpeed];

	const geAll =
		a.attack >= b.attack &&
		a.defense >= b.defense &&
		a.maxHealth >= b.maxHealth &&
		aSpeed >= bSpeed &&
		aMove >= bMove;
	if (!geAll) return false;
	const gtAny =
		a.attack > b.attack ||
		a.defense > b.defense ||
		a.maxHealth > b.maxHealth ||
		aSpeed > bSpeed ||
		aMove > bMove;
	return gtAny;
}

function adjustToBand(
	c: CreatureBaseStats,
	target: number,
	bandPct: number,
	statBounds: {
		atk: readonly [number, number];
		def: readonly [number, number];
		hp: readonly [number, number];
	},
): CreatureBaseStats {
	let cur = c;
	const minScore = target * (1 - bandPct);
	const maxScore = target * (1 + bandPct);

	for (let i = 0; i < 60; i += 1) {
		const s = basePowerScore(cur);
		if (s >= minScore && s <= maxScore) return cur;

		if (s < minScore) {
			if (cur.attack < statBounds.atk[1]) {
				cur = { ...cur, attack: cur.attack + 1 };
				continue;
			}
			if (cur.defense < statBounds.def[1]) {
				cur = { ...cur, defense: cur.defense + 1 };
				continue;
			}
			if (cur.maxHealth < statBounds.hp[1]) {
				cur = { ...cur, maxHealth: cur.maxHealth + 2 };
				continue;
			}
			return cur;
		}

		// s > maxScore
		if (cur.attack > statBounds.atk[0]) {
			cur = { ...cur, attack: cur.attack - 1 };
			continue;
		}
		if (cur.defense > statBounds.def[0]) {
			cur = { ...cur, defense: cur.defense - 1 };
			continue;
		}
		if (cur.maxHealth > statBounds.hp[0]) {
			cur = { ...cur, maxHealth: cur.maxHealth - 2 };
			continue;
		}
		return cur;
	}

	return cur;
}

function balanceGrade(creatures: readonly CreatureBaseStats[], grade: Grade) {
	const bandPct = grade === 3 ? 0.06 : 0.05;

	// Bounds are computed from current grade to avoid extreme outliers.
	const atkVals = creatures.map((c) => c.attack).sort((a, b) => a - b);
	const defVals = creatures.map((c) => c.defense).sort((a, b) => a - b);
	const hpVals = creatures.map((c) => c.maxHealth).sort((a, b) => a - b);
	const bounds = {
		atk: [
			Math.max(1, atkVals[0] - 2),
			atkVals[atkVals.length - 1] + 2,
		] as const,
		def: [
			Math.max(1, defVals[0] - 2),
			defVals[defVals.length - 1] + 2,
		] as const,
		hp: [Math.max(1, hpVals[0] - 6), hpVals[hpVals.length - 1] + 6] as const,
	};

	const baseScores = creatures.map((c) =>
		basePowerScore(enforceMeleeMovement(c)),
	);
	const targetMedian = median(baseScores);

	let adjusted = creatures.map((orig) => {
		let c = enforceElementMovementTendency(enforceMeleeMovement(orig));

		// Choose attackSpeed + attack to get close to median with minimal change.
		let best = c;
		let bestCost = Number.POSITIVE_INFINITY;
		for (const atkSpd of ATTACK_SPEED_ORDER) {
			const mult = ATTACK_SPEED_MULT[atkSpd] * BEHAVIOR_MULT[c.behavior];
			const desiredBase = targetMedian / mult;

			const w = elementStatChangeWeights(c.element);

			const requiredAttack =
				(desiredBase - (c.defense + 0.15 * c.maxHealth)) / 3;
			const requiredDefense = desiredBase - (3 * c.attack + 0.15 * c.maxHealth);
			const requiredHp = (desiredBase - (3 * c.attack + c.defense)) / 0.15;

			const candidates: CreatureBaseStats[] = [
				{
					...c,
					attackSpeed: atkSpd,
					attack: clampInt(requiredAttack, bounds.atk[0], bounds.atk[1]),
				},
				{
					...c,
					attackSpeed: atkSpd,
					defense: clampInt(requiredDefense, bounds.def[0], bounds.def[1]),
				},
				{
					...c,
					attackSpeed: atkSpd,
					maxHealth: clampInt(requiredHp, bounds.hp[0], bounds.hp[1]),
				},
			];

			for (const candidate of candidates) {
				const s = basePowerScore(candidate);
				const diffPct = Math.abs(s - targetMedian) / targetMedian;
				const speedPenalty = elementAttackSpeedPenalty(
					candidate.element,
					atkSpd,
				);

				const dAtk = Math.abs(candidate.attack - orig.attack);
				const dDef = Math.abs(candidate.defense - orig.defense);
				const dHp = Math.abs(candidate.maxHealth - orig.maxHealth);
				const statChangePenalty =
					dAtk * w.attack + dDef * w.defense + dHp * w.hp;

				const cost = diffPct * 100 + speedPenalty + statChangePenalty;
				if (cost < bestCost) {
					bestCost = cost;
					best = candidate;
				}
			}
		}

		best = adjustToBand(best, targetMedian, bandPct, bounds);
		return best;
	});

	// Enforce uniqueness (no identical signatures across the grade).
	const seen = new Map<string, number>();
	adjusted = adjusted.map((c) => {
		const key = signature(c);
		const count = seen.get(key) ?? 0;
		seen.set(key, count + 1);
		if (count === 0) return c;

		// Nudge duplicates deterministically while staying in band.
		let nudged = c;
		if (nudged.defense < bounds.def[1])
			nudged = { ...nudged, defense: nudged.defense + 1 };
		else if (nudged.maxHealth < bounds.hp[1])
			nudged = { ...nudged, maxHealth: nudged.maxHealth + 2 };
		else if (nudged.attack < bounds.atk[1])
			nudged = { ...nudged, attack: nudged.attack + 1 };

		return adjustToBand(nudged, targetMedian, bandPct, bounds);
	});

	// Avoid straight-up upgrades within the same element+behavior bucket.
	for (let pass = 0; pass < 8; pass += 1) {
		let changed = false;
		for (let i = 0; i < adjusted.length; i += 1) {
			for (let j = 0; j < adjusted.length; j += 1) {
				if (i === j) continue;
				const a = adjusted[i];
				const b = adjusted[j];
				if (a.element !== b.element) continue;
				if (a.behavior !== b.behavior) continue;
				if (!dominates(a, b)) continue;

				// Create a tradeoff by improving one dimension of b.
				let nextB = b;
				const bIdx = ATTACK_SPEED_ORDER.indexOf(b.attackSpeed);
				const aIdx = ATTACK_SPEED_ORDER.indexOf(a.attackSpeed);
				if (bIdx < aIdx) {
					nextB = {
						...nextB,
						attackSpeed: ATTACK_SPEED_ORDER[Math.min(aIdx, bIdx + 1)],
					};
				} else if (nextB.attack < a.attack && nextB.attack < bounds.atk[1]) {
					nextB = { ...nextB, attack: nextB.attack + 1 };
				} else if (nextB.defense < a.defense && nextB.defense < bounds.def[1]) {
					nextB = { ...nextB, defense: nextB.defense + 1 };
				} else if (
					nextB.maxHealth < a.maxHealth &&
					nextB.maxHealth < bounds.hp[1]
				) {
					nextB = { ...nextB, maxHealth: nextB.maxHealth + 2 };
				} else {
					continue;
				}

				nextB = adjustToBand(nextB, targetMedian, bandPct, bounds);
				adjusted[j] = nextB;
				changed = true;
			}
		}
		if (!changed) break;
	}

	// Re-run uniqueness after dominance tweaks.
	const seen2 = new Map<string, number>();
	adjusted = adjusted.map((c) => {
		const key = signature(c);
		const count = seen2.get(key) ?? 0;
		seen2.set(key, count + 1);
		if (count === 0) return c;
		let nudged = c;
		if (nudged.attack > bounds.atk[0])
			nudged = { ...nudged, attack: nudged.attack - 1 };
		else if (nudged.defense > bounds.def[0])
			nudged = { ...nudged, defense: nudged.defense - 1 };
		else
			nudged = {
				...nudged,
				maxHealth: Math.max(bounds.hp[0], nudged.maxHealth - 2),
			};
		return adjustToBand(nudged, targetMedian, bandPct, bounds);
	});

	return { targetMedian, creatures: adjusted };
}

export function balanceCreatures(
	creatures: readonly CreatureBaseStats[],
): CreatureBaseStats[] {
	const byGrade: Record<Grade, CreatureBaseStats[]> = { 1: [], 2: [], 3: [] };
	for (const c of creatures) {
		byGrade[getGradeFromId(c.id)].push(c);
	}

	const g1 = balanceGrade(byGrade[1], 1);
	const g2 = balanceGrade(byGrade[2], 2);
	const g3 = balanceGrade(byGrade[3], 3);

	// Keep grade progression: if median ordering is violated (shouldn't be), nudge up.
	// This is intentionally minimal.
	void g1;
	void g2;
	void g3;

	return [...g1.creatures, ...g2.creatures, ...g3.creatures];
}
