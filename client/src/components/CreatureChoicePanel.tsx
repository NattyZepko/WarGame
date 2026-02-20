import type { CreatureBaseStats } from '../game/core/Creature';
import type { CreatureId, StrengthenLevel } from '../game/core/types';
import { CreatureCard } from './CreatureCard';
import styles from './CreatureChoicePanel.module.css';

function getCreatureGradeFromId(id: CreatureId): 1 | 2 | 3 {
	if (id.startsWith('g3-')) return 3;
	if (id.startsWith('g2-')) return 2;
	return 1;
}

function getAfterPickStrengthenLevel(
	creatureId: CreatureId,
	strengthenLevels: Record<CreatureId, StrengthenLevel>,
): StrengthenLevel {
	const existing = strengthenLevels[creatureId];
	if (existing === undefined) return 0;
	return Math.min(2, existing + 1) as StrengthenLevel;
}

export function CreatureChoicePanel({
	choices,
	strengthenLevels,
	onPick,
}: {
	choices: readonly CreatureBaseStats[];
	strengthenLevels: Record<CreatureId, StrengthenLevel>;
	onPick: (creatureId: CreatureId) => void;
}) {
	return (
		<div className={styles.panel}>
			<div className={styles.hint}>
				Picking the same creature strengthens it. Asterisk * indicates the
				strengthen level after picking.
			</div>
			<div className={styles.choices}>
				{choices.map((creature) => {
					const afterPick = getAfterPickStrengthenLevel(
						creature.id,
						strengthenLevels,
					);
					const grade = getCreatureGradeFromId(creature.id);
					const gradeClass =
						grade === 3
							? styles.grade3Choice
							: grade === 2
								? styles.grade2Choice
								: '';
					return (
						<button
							key={creature.id}
							type="button"
							className={`${styles.choiceButton} ${gradeClass}`}
							onClick={() => onPick(creature.id)}
						>
							<CreatureCard creature={creature} strengthenLevel={afterPick} />
						</button>
					);
				})}
			</div>
		</div>
	);
}
