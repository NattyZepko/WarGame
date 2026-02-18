import type { RoundPlan } from '../game/core/RoundPlan';
import type { CreatureId, StrengthenLevel } from '../game/core/types';

import styles from './OpponentPlanPreview.module.css';

export interface OpponentPlanPreviewProps {
	plan: RoundPlan;
	getCreatureName: (id: CreatureId) => string;
	getCreatureNameColor?: (id: CreatureId) => string;
	onCreatureHover?: (
		creatureId: CreatureId | null,
		side: 'player' | 'opponent' | null,
	) => void;
}

function stars(level: StrengthenLevel) {
	return level === 0 ? '' : '*'.repeat(level);
}

export function OpponentPlanPreview({
	plan,
	getCreatureName,
	getCreatureNameColor,
	onCreatureHover,
}: OpponentPlanPreviewProps) {
	return (
		<div className={styles.root}>
			<div className={styles.title}>Opponent plan</div>
			<div className={styles.grid}>
				{[1, 2, 3, 4].map((waveIndex) => {
					const wave = plan.waves.find((w) => w.index === waveIndex);
					const slots = wave?.slots ?? [
						{ creatureId: null },
						{ creatureId: null },
					];

					return (
						<div key={waveIndex} className={styles.row}>
							<div className={styles.waveLabel}>Wave {waveIndex}</div>
							{slots.map((slot, i) => {
								const id = slot.creatureId;
								if (!id) {
									return (
										<div key={i} className={styles.cellEmpty}>
											Empty
										</div>
									);
								}

								const level = plan.creatureStrengthenLevels[id] ?? 0;
								return (
									<div
										key={i}
										className={styles.cell}
										onMouseEnter={() => onCreatureHover?.(id, 'opponent')}
										onMouseLeave={() => onCreatureHover?.(null, null)}
									>
										<div
											className={styles.name}
											style={{ color: getCreatureNameColor?.(id) ?? 'inherit' }}
										>
											{getCreatureName(id)}
										</div>
										<div className={styles.stars}>{stars(level)}</div>
									</div>
								);
							})}
						</div>
					);
				})}
			</div>
		</div>
	);
}
