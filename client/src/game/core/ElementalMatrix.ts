import { ElementType } from './types';

export function hasElementAdvantage(
	attacker: ElementType,
	defender: ElementType,
): boolean {
	switch (attacker) {
		case ElementType.Fire:
			return defender === ElementType.Wind || defender === ElementType.Earth;
		case ElementType.Wind:
			return (
				defender === ElementType.Earth || defender === ElementType.Electric
			);
		case ElementType.Earth:
			return defender === ElementType.Electric || defender === ElementType.Ice;
		case ElementType.Electric:
			return defender === ElementType.Ice || defender === ElementType.Water;
		case ElementType.Ice:
			return defender === ElementType.Water || defender === ElementType.Fire;
		case ElementType.Water:
			return defender === ElementType.Fire || defender === ElementType.Wind;
		default:
			return false;
	}
}

export function getElementDamageMultiplier(
	attacker: ElementType,
	defender: ElementType,
): number {
	return hasElementAdvantage(attacker, defender) ? 1.5 : 1.0;
}
