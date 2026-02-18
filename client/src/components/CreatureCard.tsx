import type { CreatureBaseStats } from '../game/core/Creature';
import type { StrengthenLevel } from '../game/core/types';
import styles from './CreatureCard.module.css';

function humanize(value: string): string {
	if (value === 'aoe') return 'AoE';
	return value
		.split('-')
		.map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
		.join(' ');
}

export function CreatureCard({
	creature,
	strengthenLevel,
}: {
	creature: CreatureBaseStats;
	strengthenLevel: StrengthenLevel;
}) {
	const elementColor = (() => {
		switch (creature.element) {
			case 'fire':
				return '#ff5b5b';
			case 'water':
				return '#4aa3ff';
			case 'electric':
				return '#ffd84a';
			case 'earth':
				return '#c18b5a';
			case 'wind':
				return '#4be28a';
			case 'ice':
				return '#a77bff';
			default:
				return '#e6e8ef';
		}
	})();

	const safeStrengthen: StrengthenLevel = strengthenLevel ?? 0;
	const stars = safeStrengthen === 0 ? '' : '*'.repeat(safeStrengthen);

	const hp = creature.maxHealth + 10 * safeStrengthen;
	const attack = creature.attack + safeStrengthen;
	const defense = creature.defense + safeStrengthen;

	return (
		<div className={styles.card}>
			<div className={styles.header}>
				<div className={styles.name} style={{ color: elementColor }}>
					{creature.name}
				</div>
				{stars ? <div className={styles.stars}>{stars}</div> : null}
			</div>
			<div className={styles.meta}>
				Element: {humanize(creature.element)} • Behavior:{' '}
				{humanize(creature.behavior)}
			</div>
			<div className={styles.stats}>
				<div className={styles.stat}>
					<div className={styles.label}>HP</div>
					<div className={styles.value}>{hp}</div>
				</div>
				<div className={styles.stat}>
					<div className={styles.label}>ATK</div>
					<div className={styles.value}>{attack}</div>
				</div>
				<div className={styles.stat}>
					<div className={styles.label}>DEF</div>
					<div className={styles.value}>{defense}</div>
				</div>
				<div className={styles.stat}>
					<div className={styles.label}>Atk speed</div>
					<div className={styles.value}>{humanize(creature.attackSpeed)}</div>
				</div>
				<div className={styles.stat}>
					<div className={styles.label}>Move speed</div>
					<div className={styles.value}>{humanize(creature.movementSpeed)}</div>
				</div>
			</div>
		</div>
	);
}
