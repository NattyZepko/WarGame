import type React from 'react';
import type { CreatureId } from '../game/core/types';

import styles from './WavePlannerGrid.module.css';

export type GridWave = {
	index: number; // 1..4
	slots: readonly [CreatureId | null, CreatureId | null];
};

export interface WavePlannerGridProps {
	waves: readonly GridWave[];
	selectedCreatureId: CreatureId | null;
	getCreatureLabel: (id: CreatureId) => string;
	getCreatureTextColor?: (id: CreatureId) => string;
	getSlotIndicators?: (args: { waveIndex: number; creatureId: CreatureId }) => {
		up: boolean;
		down: boolean;
	};
	onSlotAssign: (args: {
		waveIndex: number;
		slotIndex: 0 | 1;
		creatureId: CreatureId;
	}) => void;
	onSlotClear: (args: { waveIndex: number; slotIndex: 0 | 1 }) => void;
	hoverSide: 'player' | 'opponent';
	onCreatureHover?: (
		creatureId: CreatureId | null,
		side: 'player' | 'opponent' | null,
	) => void;
}

type DragPayload =
	| { creatureId: CreatureId; source: 'pool' }
	| {
			creatureId: CreatureId;
			source: 'grid';
			waveIndex: number;
			slotIndex: 0 | 1;
	  };

function readDragPayload(e: React.DragEvent): DragPayload | null {
	const raw = e.dataTransfer.getData('application/wargame-creature');
	if (!raw) return null;
	try {
		const parsed = JSON.parse(raw) as DragPayload;
		if (!parsed || typeof parsed !== 'object') return null;
		if (!('creatureId' in parsed) || typeof parsed.creatureId !== 'string')
			return null;
		if (
			!('source' in parsed) ||
			(parsed.source !== 'pool' && parsed.source !== 'grid')
		) {
			return null;
		}
		return parsed;
	} catch {
		return null;
	}
}

export function WavePlannerGrid(props: WavePlannerGridProps) {
	return (
		<div className={styles.root}>
			<div className={styles.header}>
				<div className={styles.title}>Wave planner</div>
				<div className={styles.hint}>Waves spawn 5 seconds apart.</div>
			</div>
			<div className={styles.grid}>
				{props.waves.map((wave) => (
					<div key={wave.index} className={styles.row}>
						<div className={styles.waveLabel}>Wave {wave.index}</div>
						{wave.slots.map((creatureId, slotIndex) => {
							const filled = creatureId !== null;
							const canAssign = !filled && props.selectedCreatureId !== null;
							const slotText = creatureId
								? props.getCreatureLabel(creatureId)
								: canAssign
									? 'Click to place'
									: 'Drop here';

							const indicators =
								filled && creatureId && props.getSlotIndicators
									? props.getSlotIndicators({
											waveIndex: wave.index,
											creatureId,
										})
									: null;

							return (
								<button
									key={slotIndex}
									type="button"
									className={filled ? styles.cell : styles.cellEmpty}
									draggable={filled}
									onDragStart={(e) => {
										if (!creatureId) return;
										e.dataTransfer.setData(
											'application/wargame-creature',
											JSON.stringify({
												creatureId,
												source: 'grid',
												waveIndex: wave.index,
												slotIndex: slotIndex as 0 | 1,
											}),
										);
									}}
									onDragOver={(e) => {
										e.preventDefault();
									}}
									onDrop={(e) => {
										e.preventDefault();
										const payload = readDragPayload(e);
										if (!payload) return;
										// Dropping onto same slot: no-op
										if (
											payload.source === 'grid' &&
											payload.waveIndex === wave.index &&
											payload.slotIndex === (slotIndex as 0 | 1)
										) {
											return;
										}
										// Grid -> grid onto a filled slot: swap.
										if (payload.source === 'grid' && creatureId !== null) {
											props.onSlotAssign({
												waveIndex: payload.waveIndex,
												slotIndex: payload.slotIndex,
												creatureId,
											});
											props.onSlotAssign({
												waveIndex: wave.index,
												slotIndex: slotIndex as 0 | 1,
												creatureId: payload.creatureId,
											});
											return;
										}
										props.onSlotAssign({
											waveIndex: wave.index,
											slotIndex: slotIndex as 0 | 1,
											creatureId: payload.creatureId,
										});
									}}
									onClick={() => {
										if (filled) {
											props.onSlotClear({
												waveIndex: wave.index,
												slotIndex: slotIndex as 0 | 1,
											});
											return;
										}
										if (!props.selectedCreatureId) return;
										props.onSlotAssign({
											waveIndex: wave.index,
											slotIndex: slotIndex as 0 | 1,
											creatureId: props.selectedCreatureId,
										});
									}}
									onMouseEnter={() =>
										props.onCreatureHover?.(
											creatureId,
											creatureId ? props.hoverSide : null,
										)
									}
									onMouseLeave={() => props.onCreatureHover?.(null, null)}
								>
									{filled && creatureId ? (
										<span className={styles.cellInner}>
											<span
												className={styles.cellLabel}
												style={{
													color:
														props.getCreatureTextColor?.(creatureId) ??
														'inherit',
												}}
											>
												{slotText}
											</span>
											{indicators && (indicators.up || indicators.down) ? (
												<span className={styles.indicators} aria-hidden="true">
													{indicators.up ? (
														<span className={styles.indicatorUp}>↑</span>
													) : null}
													{indicators.down ? (
														<span className={styles.indicatorDown}>↓</span>
													) : null}
												</span>
											) : null}
										</span>
									) : (
										slotText
									)}
								</button>
							);
						})}
					</div>
				))}
			</div>
		</div>
	);
}
