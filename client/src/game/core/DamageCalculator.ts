import { CreatureInstance } from './Creature';
import { getElementDamageMultiplier } from './ElementalMatrix';

export function computeDamage(
	attacker: CreatureInstance,
	defender: CreatureInstance,
): number {
	const base = attacker.attack * 5;
	const mitigationFactor = 1 - defender.defense * 0.05;
	const mitigated = base * Math.max(0.2, mitigationFactor);
	const multiplier = getElementDamageMultiplier(
		attacker.element,
		defender.element,
	);
	const raw = mitigated * multiplier;
	return Math.max(1, Math.floor(raw));
}
