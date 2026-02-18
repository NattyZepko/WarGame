import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { BattleFieldCanvas } from '../components/BattleFieldCanvas';
import { Button } from '../components/Button';
import { ConfettiCanvas } from '../components/ConfettiCanvas';
import { CreatureCard } from '../components/CreatureCard';
import { CreatureChoicePanel } from '../components/CreatureChoicePanel';
import { OpponentPlanPreview } from '../components/OpponentPlanPreview';
import { PlayerNameBanner } from '../components/PlayerNameBanner';
import { WavePlannerGrid } from '../components/WavePlannerGrid';
import type { BattleSimulation } from '../game/core/BattleSimulation';
import { hasElementAdvantage } from '../game/core/ElementalMatrix';
import { GameConfig } from '../game/core/GameConfig';
import type { RoundPlan } from '../game/core/RoundPlan';
import { RoundOutcome } from '../game/core/RoundResult';
import type { CreatureId, StrengthenLevel } from '../game/core/types';
import { CanvasBattleRenderer } from '../game/rendering/CanvasBattleRenderer';
import { useGameServices } from '../game/services/GameServicesContext';
import { GamePhase } from '../game/state/GameStateMachine';
import { PlanningPhaseController } from '../game/state/PlanningPhaseController';
import { SelectionPhaseController } from '../game/state/SelectionPhaseController';
import { WavePhaseController } from '../game/state/WavePhaseController';
import styles from './GameScreen.module.css';
import { useOpponentPlan } from './useOpponentPlan';

function WaveTimerPie(props: {
	secondsRemaining: number | null;
	intervalSeconds: number;
	accent: string;
	label: string;
}) {
	const isActive =
		props.secondsRemaining !== null && Number.isFinite(props.secondsRemaining);
	const safeRemaining = isActive ? Math.max(0, props.secondsRemaining!) : 0;
	const denom = props.intervalSeconds > 0 ? props.intervalSeconds : 1;
	const pct = Math.max(0, Math.min(1, safeRemaining / denom));

	const size = 54;
	const r = 20;
	const c = Math.PI * 2 * r;
	const dash = pct * c;

	return (
		<div className={styles.waveTimer} aria-label={`${props.label} wave timer`}>
			<svg
				className={styles.waveTimerSvg}
				width={size}
				height={size}
				viewBox={`0 0 ${size} ${size}`}
				role="img"
			>
				<circle
					cx={size / 2}
					cy={size / 2}
					r={r}
					fill="none"
					stroke="rgba(255,255,255,0.14)"
					strokeWidth={5}
				/>
				<circle
					cx={size / 2}
					cy={size / 2}
					r={r}
					fill="none"
					stroke={isActive ? props.accent : 'rgba(255,255,255,0.10)'}
					strokeWidth={5}
					strokeLinecap="round"
					strokeDasharray={`${dash} ${c}`}
					transform={`rotate(-90 ${size / 2} ${size / 2})`}
				/>
				<text
					x={size / 2}
					y={size / 2 - 3}
					textAnchor="middle"
					dominantBaseline="middle"
					fill="rgba(255,255,255,0.92)"
					fontSize={11}
					fontWeight={850}
				>
					{props.label}
				</text>
				<text
					x={size / 2}
					y={size / 2 + 12}
					textAnchor="middle"
					dominantBaseline="middle"
					fill={isActive ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.55)'}
					fontSize={12}
					fontWeight={750}
				>
					{isActive ? String(Math.ceil(safeRemaining)) : '—'}
				</text>
			</svg>
		</div>
	);
}

function BattleWaveTimerGutters(props: { simulation: BattleSimulation }) {
	const [timers, setTimers] = useState<{
		player: number | null;
		opponent: number | null;
	}>(() => ({ player: null, opponent: null }));

	useEffect(() => {
		let raf = 0;
		let cancelled = false;
		const tick = () => {
			if (cancelled) return;
			const state = props.simulation.getState();
			setTimers({
				player: state.playerNextWaveSecondsRemaining,
				opponent: state.opponentNextWaveSecondsRemaining,
			});
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => {
			cancelled = true;
			cancelAnimationFrame(raf);
		};
	}, [props.simulation]);

	const intervalSeconds = GameConfig.waveSpawnIntervalSeconds;
	return (
		<>
			<div
				className={`${styles.waveTimerGutter} ${styles.waveTimerGutterLeft}`}
			>
				<WaveTimerPie
					secondsRemaining={timers.player}
					intervalSeconds={intervalSeconds}
					accent="rgba(255,80,80,0.95)"
					label="P"
				/>
			</div>
			<div
				className={`${styles.waveTimerGutter} ${styles.waveTimerGutterRight}`}
			>
				<WaveTimerPie
					secondsRemaining={timers.opponent}
					intervalSeconds={intervalSeconds}
					accent="rgba(80,140,255,0.95)"
					label="O"
				/>
			</div>
		</>
	);
}

export function GameScreen() {
	const navigate = useNavigate();
	const { creatureRepository, planRepository, gameStateMachine } =
		useGameServices();
	const [renderTick, setRenderTick] = useState(0);
	void renderTick;
	const [playerName] = useState(() => {
		try {
			return localStorage.getItem('wargame.playerName') ?? 'Player';
		} catch {
			return 'Player';
		}
	});

	useEffect(() => {
		// If the user refreshed /game directly, bootstrap a session.
		if (!gameStateMachine.getState()) {
			gameStateMachine.startNewSession(playerName);
			gameStateMachine.startRound(1);
			setRenderTick((x) => x + 1);
		}
	}, [gameStateMachine, playerName]);

	const phase = gameStateMachine.getPhase();
	const roundIndex = gameStateMachine.getCurrentRoundIndex();

	const [planningController, setPlanningController] =
		useState<PlanningPhaseController | null>(null);
	const [selectedCreatureId, setSelectedCreatureId] =
		useState<CreatureId | null>(null);

	const [confirmStatus, setConfirmStatus] = useState<
		'idle' | 'saving' | 'error'
	>('idle');
	const [confirmError, setConfirmError] = useState<unknown>(null);
	const [battlePlayerPlan, setBattlePlayerPlan] = useState<RoundPlan | null>(
		null,
	);
	const [battleOpponentPlan, setBattleOpponentPlan] =
		useState<RoundPlan | null>(null);
	const [battleWinner, setBattleWinner] = useState<
		'player' | 'opponent' | null
	>(null);
	const [hoveredCreatureId, setHoveredCreatureId] = useState<CreatureId | null>(
		null,
	);
	const [hoveredCreatureSide, setHoveredCreatureSide] = useState<
		'player' | 'opponent' | null
	>(null);

	const getElementColor = useCallback((element: string): string => {
		switch (element) {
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
	}, []);

	const getCreatureNameColor = useCallback(
		(id: CreatureId): string => {
			const element = creatureRepository.getById(id)?.element;
			return element ? getElementColor(element) : '#e6e8ef';
		},
		[creatureRepository, getElementColor],
	);

	const waveController = useMemo(
		() => new WavePhaseController(creatureRepository),
		[creatureRepository],
	);
	const battleRenderer = useMemo(() => new CanvasBattleRenderer(), []);
	const selection = useMemo(
		() => new SelectionPhaseController(creatureRepository),
		[creatureRepository],
	);
	// creatureRepository is loaded in GameBoot

	useEffect(() => {
		if (phase !== GamePhase.RoundSelection) return;
		const isNewRound = selection.getRoundIndex() !== roundIndex;
		const notStartedYet =
			selection.getPicksMade() === 0 &&
			selection.getCurrentChoices().length === 0;

		// Ensure the controller initializes exactly once per round.
		if (isNewRound || notStartedYet) {
			selection.startSelectionForRoundWithOwned({
				roundIndex,
				ownedCreatureIds: gameStateMachine.getOwnedCreatureIds(),
				ownedCreatureStrengthenLevels:
					gameStateMachine.getOwnedCreatureStrengthenLevels(),
			});
			setBattleWinner(null);
			setBattlePlayerPlan(null);
			setBattleOpponentPlan(null);
			waveController.reset();
			setRenderTick((x) => x + 1);
		}
	}, [gameStateMachine, phase, roundIndex, selection, waveController]);

	const opponent = useOpponentPlan(roundIndex, planRepository);

	const playerSelectedCreatures = gameStateMachine.getOwnedCreatureIds();
	const playerStrengthenLevels =
		gameStateMachine.getOwnedCreatureStrengthenLevels();

	useEffect(() => {
		if (phase !== GamePhase.RoundPlanning) {
			if (planningController) setPlanningController(null);
			if (selectedCreatureId) setSelectedCreatureId(null);
			return;
		}

		// If we somehow entered planning without a controller, create one once.
		if (!planningController) {
			if (!selection.isSelectionComplete()) {
				throw new Error('Entered planning phase without completing selection');
			}
			setPlanningController(
				new PlanningPhaseController({
					playerSelectedCreatures,
					playerCreatureStrengthenLevels: playerStrengthenLevels,
					opponentPlan: opponent.data,
				}),
			);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [phase]);

	const stars = useCallback((level: StrengthenLevel | undefined) => {
		const safe = level ?? 0;
		return safe === 0 ? '' : '*'.repeat(safe);
	}, []);

	const humanize = useCallback((value: string): string => {
		if (value === 'aoe') return 'AoE';
		return value
			.split('-')
			.map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
			.join(' ');
	}, []);

	type OwnedSortKey =
		| 'name'
		| 'element'
		| 'behavior'
		| 'hp'
		| 'atk'
		| 'def'
		| 'atkSpeed'
		| 'moveSpeed';

	const [ownedSort, setOwnedSort] = useState<{
		key: OwnedSortKey;
		dir: 'asc' | 'desc';
	}>(() => ({ key: 'name', dir: 'asc' }));

	const onOwnedHeaderClick = useCallback((key: OwnedSortKey) => {
		setOwnedSort((prev) => {
			if (prev.key !== key) return { key, dir: 'asc' };
			return { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' };
		});
	}, []);

	const getOwnedSortLabel = useCallback(
		(key: OwnedSortKey): string => {
			if (ownedSort.key !== key) return '';
			return ownedSort.dir === 'asc' ? ' ▲' : ' ▼';
		},
		[ownedSort.dir, ownedSort.key],
	);

	const getCreatureLabel = useCallback(
		(id: CreatureId) => {
			const name = creatureRepository.getById(id)?.name ?? id;
			const s = stars(playerStrengthenLevels[id]);
			return s ? `${name} ${s}` : name;
		},
		[creatureRepository, playerStrengthenLevels, stars],
	);

	const gridWaves = useMemo(() => {
		void renderTick;
		return planningController?.getGridState().waves ?? [];
	}, [planningController, renderTick]);
	const placedCreatureIds = useMemo(() => {
		const ids = new Set<CreatureId>();
		for (const wave of gridWaves) {
			for (const slot of wave.slots) {
				if (slot.creatureId) ids.add(slot.creatureId);
			}
		}
		return ids;
	}, [gridWaves]);

	const availableOwnedCreatureIds = useMemo(() => {
		return playerSelectedCreatures.filter((id) => !placedCreatureIds.has(id));
	}, [placedCreatureIds, playerSelectedCreatures]);

	const availableOwnedCreatureRows = useMemo(() => {
		type RepoCreature = NonNullable<
			ReturnType<typeof creatureRepository.getById>
		>;
		type OwnedRow = {
			id: CreatureId;
			name: string;
			element: string;
			behavior: string;
			hp: number;
			atk: number;
			def: number;
			atkSpeed: RepoCreature['attackSpeed'];
			moveSpeed: RepoCreature['movementSpeed'];
			atkSpeedLabel: string;
			moveSpeedLabel: string;
			creature: RepoCreature;
		};

		const speedRank = (value: unknown): number => {
			switch (String(value)) {
				case 'slow':
					return 1;
				case 'medium':
					return 2;
				case 'fast':
					return 3;
				case 'very-fast':
					return 4;
				default:
					return 0;
			}
		};

		const rows: OwnedRow[] = [];
		for (const id of availableOwnedCreatureIds) {
			const creature = creatureRepository.getById(id);
			if (!creature) continue;
			const strengthen = playerStrengthenLevels[id] ?? 0;
			rows.push({
				id,
				name: getCreatureLabel(id),
				element: humanize(creature.element),
				behavior: humanize(creature.behavior),
				hp: creature.maxHealth + 12 * strengthen,
				atk: creature.attack + 2 * strengthen,
				def: creature.defense + 2 * strengthen,
				atkSpeed: creature.attackSpeed,
				moveSpeed: creature.movementSpeed,
				atkSpeedLabel: humanize(creature.attackSpeed),
				moveSpeedLabel: humanize(creature.movementSpeed),
				creature,
			});
		}

		const dirMul = ownedSort.dir === 'asc' ? 1 : -1;
		const cmpStr = (a: string, b: string) => a.localeCompare(b) * dirMul;
		const cmpNum = (a: number, b: number) => (a - b) * dirMul;

		return [...rows].sort((a, b) => {
			switch (ownedSort.key) {
				case 'name':
					return cmpStr(a.name, b.name);
				case 'element':
					return cmpStr(a.element, b.element);
				case 'behavior':
					return cmpStr(a.behavior, b.behavior);
				case 'hp':
					return cmpNum(a.hp, b.hp);
				case 'atk':
					return cmpNum(a.atk, b.atk);
				case 'def':
					return cmpNum(a.def, b.def);
				case 'atkSpeed':
					return cmpNum(speedRank(a.atkSpeed), speedRank(b.atkSpeed));
				case 'moveSpeed':
					return cmpNum(speedRank(a.moveSpeed), speedRank(b.moveSpeed));
				default:
					return 0;
			}
		});
	}, [
		availableOwnedCreatureIds,
		creatureRepository,
		getCreatureLabel,
		humanize,
		ownedSort.dir,
		ownedSort.key,
		playerStrengthenLevels,
	]);

	const canConfirm =
		phase === GamePhase.RoundPlanning &&
		planningController !== null &&
		planningController.isPlanValid() &&
		opponent.status === 'ready' &&
		confirmStatus !== 'saving';

	const goToPlanning = useCallback(() => {
		const ownedCreatureIds = selection.getOwnedCreatureIds();
		const ownedCreatureStrengthenLevels = selection.getStrengthenLevels();
		gameStateMachine.setOwnedCreatures({
			ownedCreatureIds,
			ownedCreatureStrengthenLevels,
		});
		gameStateMachine.moveToPlanningPhase({
			selectionComplete: selection.isSelectionComplete(),
		});
		setPlanningController(
			new PlanningPhaseController({
				playerSelectedCreatures: ownedCreatureIds,
				playerCreatureStrengthenLevels: ownedCreatureStrengthenLevels,
				opponentPlan: opponent.data,
			}),
		);
		setSelectedCreatureId(null);
		setRenderTick((x) => x + 1);
	}, [gameStateMachine, opponent.data, selection]);

	const pickCreature = useCallback(
		(creatureId: string) => {
			try {
				selection.chooseCreature(creatureId);
				gameStateMachine.setOwnedCreatures({
					ownedCreatureIds: selection.getOwnedCreatureIds(),
					ownedCreatureStrengthenLevels: selection.getStrengthenLevels(),
				});

				if (selection.isSelectionComplete()) {
					goToPlanning();
					return;
				}
				setRenderTick((x) => x + 1);
			} catch (e) {
				// selection errors should be visible during development

				console.error(e);
			}
		},
		[gameStateMachine, goToPlanning, selection],
	);

	const onCreatureHover = useCallback(
		(creatureId: CreatureId | null, side: 'player' | 'opponent' | null) => {
			// Keep the last hovered creature visible in the panel.
			if (!creatureId || !side) return;
			setHoveredCreatureId(creatureId);
			setHoveredCreatureSide(side);
		},
		[],
	);

	const phaseLabel = useMemo(() => {
		switch (phase) {
			case GamePhase.RoundSelection:
				return 'Selection';
			case GamePhase.RoundPlanning:
				return 'Planning';
			case GamePhase.RoundBattle:
				return 'Battle';
			case GamePhase.GameOver:
				return 'Game Over';
			default:
				return '';
		}
	}, [phase]);

	useEffect(() => {
		if (!selectedCreatureId) return;
		if (placedCreatureIds.has(selectedCreatureId)) {
			setSelectedCreatureId(null);
		}
	}, [placedCreatureIds, selectedCreatureId]);

	const getSlotIndicators = useCallback(
		(args: { waveIndex: number; creatureId: CreatureId }) => {
			const opponentPlan = opponent.data;
			if (!opponentPlan) return { up: false, down: false };
			const playerElement = creatureRepository.getById(
				args.creatureId,
			)?.element;
			if (!playerElement) return { up: false, down: false };

			const opponentWave = opponentPlan.waves.find(
				(w) => w.index === args.waveIndex,
			);
			const opponentIds =
				opponentWave?.slots
					.map((s) => s.creatureId)
					.filter((id): id is CreatureId => Boolean(id)) ?? [];

			let up = false;
			let down = false;
			for (const oppId of opponentIds) {
				const oppElement = creatureRepository.getById(oppId)?.element;
				if (!oppElement) continue;
				if (hasElementAdvantage(playerElement, oppElement)) up = true;
				if (hasElementAdvantage(oppElement, playerElement)) down = true;
				if (up && down) break;
			}

			return { up, down };
		},
		[creatureRepository, opponent.data],
	);

	const confirmPlan = useCallback(() => {
		if (!planningController) return;
		if (opponent.status !== 'ready') return;
		if (!planningController.isPlanValid()) return;

		setConfirmStatus('saving');
		setConfirmError(null);
		void (async () => {
			try {
				const playerPlan = planningController.buildRoundPlan({
					roundIndex,
					ownerName: playerName,
				});
				await planRepository.savePlayerPlan(playerPlan);

				let effectiveOpponentPlan = opponent.data;
				if (!effectiveOpponentPlan) {
					const mirrorOpponentPlan: RoundPlan = {
						...playerPlan,
						ownerName: `${playerName} (mirror)`,
					};
					await planRepository.savePlayerPlan(mirrorOpponentPlan);
					effectiveOpponentPlan = mirrorOpponentPlan;
				}

				setBattlePlayerPlan(playerPlan);
				setBattleOpponentPlan(effectiveOpponentPlan);
				waveController.startWaveBattle({
					roundIndex,
					playerPlan,
					opponentPlan: effectiveOpponentPlan,
				});
				setBattleWinner(null);
				gameStateMachine.moveToBattlePhase({ planValid: true });
				setRenderTick((x) => x + 1);
				setConfirmStatus('idle');
			} catch (e) {
				setConfirmError(e);
				setConfirmStatus('error');
			}
		})();
	}, [
		gameStateMachine,
		opponent.data,
		opponent.status,
		planRepository,
		playerName,
		planningController,
		roundIndex,
		waveController,
	]);

	const opponentName =
		phase === GamePhase.RoundBattle
			? (battleOpponentPlan?.ownerName ?? '')
			: opponent.status === 'loading'
				? 'Loading…'
				: (opponent.data?.ownerName ?? '');

	const livesRemaining = gameStateMachine.getLivesRemaining();
	const willLoseLife = battleWinner === 'opponent' ? 1 : 0;
	const nextLivesPreview = Math.max(0, livesRemaining - willLoseLife);
	const willEndAfterThisRound =
		battleWinner !== null &&
		(nextLivesPreview <= 0 || roundIndex >= GameConfig.totalRounds);
	const topBarLives = battleWinner ? nextLivesPreview : livesRemaining;
	const roundResults = gameStateMachine.getState()?.roundResults ?? [];
	const lastResult =
		roundResults.length > 0 ? roundResults[roundResults.length - 1] : null;
	const isWinGameOver =
		phase === GamePhase.GameOver &&
		lastResult?.roundIndex === GameConfig.totalRounds &&
		lastResult?.outcome === RoundOutcome.PlayerWin;
	const gameOverSubtitle = isWinGameOver
		? 'You conquered all 10 rounds.'
		: livesRemaining <= 0
			? 'All lives depleted.'
			: 'The final round is over.';
	const outcomePreview = battleWinner
		? battleWinner === 'player'
			? RoundOutcome.PlayerWin
			: RoundOutcome.PlayerLose
		: null;
	const outcomesForProgress = (() => {
		const outcomes = roundResults.map((r) => r.outcome);
		// While showing the round result, include the current round outcome as well.
		if (outcomePreview && outcomes.length < roundIndex)
			outcomes.push(outcomePreview);
		return outcomes.slice(0, GameConfig.totalRounds);
	})();

	const endRoundAndContinue = useCallback(() => {
		if (!battleWinner) return;
		const outcome =
			battleWinner === 'player'
				? RoundOutcome.PlayerWin
				: RoundOutcome.PlayerLose;

		waveController.reset();
		setPlanningController(null);
		setSelectedCreatureId(null);
		setHoveredCreatureId(null);
		setHoveredCreatureSide(null);
		setBattlePlayerPlan(null);
		setBattleOpponentPlan(null);
		setBattleWinner(null);
		setConfirmStatus('idle');
		setConfirmError(null);

		gameStateMachine.onRoundEnd(outcome);
		setRenderTick((x) => x + 1);
	}, [battleWinner, gameStateMachine, waveController]);

	return (
		<div className={styles.layout}>
			<header className={styles.header}>
				<PlayerNameBanner playerName={playerName} opponentName={opponentName} />
			</header>

			<main className={styles.main}>
				<div
					className={`${styles.topBar} ${
						phase === GamePhase.RoundSelection ? styles.topBarSelection : ''
					} ${battleWinner ? styles.topBarResult : ''}`}
				>
					<div />
					<div className={styles.topBarCenter}>
						<div className={styles.roundText}>
							Round {roundIndex}
							{phaseLabel ? ` – ${phaseLabel}` : ''}
						</div>
						<div className={styles.progressDots} aria-label="Round progress">
							{Array.from({ length: GameConfig.totalRounds }).map((_, i) => {
								const outcome = outcomesForProgress[i];
								const dotClass =
									outcome === RoundOutcome.PlayerWin
										? styles.progressDotWin
										: outcome === RoundOutcome.PlayerLose
											? styles.progressDotLose
											: '';
								return (
									<span
										key={i}
										className={`${styles.progressDot} ${dotClass}`}
									/>
								);
							})}
						</div>
						<div
							className={styles.livesCompact}
							aria-label={`Lives ${topBarLives}`}
						>
							<span className={styles.heart}>♥</span>
							<span>{topBarLives}</span>
						</div>
					</div>
					<div />
				</div>

				{phase === GamePhase.GameOver ? (
					<div className={styles.gameOverWrap}>
						{isWinGameOver ? (
							<ConfettiCanvas active className={styles.confettiCanvas} />
						) : null}
						<div className={styles.gameOverPanel}>
							<div className={styles.gameOverTitle}>
								{isWinGameOver ? 'You win!' : 'You lose'}
							</div>
							<div className={styles.gameOverSubtitle}>{gameOverSubtitle}</div>
							<div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
								<Button
									onClick={() => {
										gameStateMachine.goToMainMenu();
										navigate('/');
										setRenderTick((x) => x + 1);
									}}
								>
									Back to main menu
								</Button>
							</div>
						</div>
					</div>
				) : phase === GamePhase.RoundSelection ? (
					<div style={{ display: 'grid', gap: 12 }}>
						<div style={{ opacity: 0.75 }}>
							Pick {selection.getPicksMade() + 1} / 4 (duplicates strengthen)
						</div>
						<CreatureChoicePanel
							choices={selection.getCurrentChoices()}
							strengthenLevels={playerStrengthenLevels}
							onPick={pickCreature}
						/>

						<div style={{ marginTop: 8, opacity: 0.85 }}>
							Owned ({selection.getOwnedCreatureIds().length}):
						</div>
						<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
							{selection.getOwnedCreatureIds().map((id) => (
								<div
									key={id}
									style={{
										padding: '6px 10px',
										borderRadius: 999,
										border: '1px solid rgba(255,255,255,0.14)',
										opacity: 0.9,
									}}
								>
									<span style={{ color: getCreatureNameColor(id) }}>
										{getCreatureLabel(id)}
									</span>
								</div>
							))}
						</div>
						{selection.isSelectionComplete() ? (
							<div style={{ marginTop: 12, opacity: 0.8 }}>
								Preparing planning…
							</div>
						) : null}
					</div>
				) : phase === GamePhase.RoundPlanning ? (
					<div style={{ display: 'grid', gap: 14 }}>
						<div
							style={{
								display: 'grid',
								gap: 16,
								gridTemplateColumns: '2fr 1fr',
							}}
						>
							<div>
								<div style={{ opacity: 0.75, marginBottom: 8 }}>
									Drag creatures into slots. Drag out to remove. Wave 1 cannot
									be empty.
								</div>
								{planningController ? (
									<WavePlannerGrid
										waves={planningController.getGridState().waves.map((w) => ({
											index: w.index,
											slots: [w.slots[0].creatureId, w.slots[1].creatureId],
										}))}
										selectedCreatureId={selectedCreatureId}
										getCreatureLabel={getCreatureLabel}
										getCreatureTextColor={getCreatureNameColor}
										getSlotIndicators={getSlotIndicators}
										onCreatureHover={(id, side) => onCreatureHover(id, side)}
										hoverSide="player"
										onSlotAssign={(args) => {
											planningController.assignCreatureToSlot({
												waveIndex: args.waveIndex,
												slotIndex: args.slotIndex,
												creatureId: args.creatureId,
											});
											setRenderTick((x) => x + 1);
										}}
										onSlotClear={(args) => {
											planningController.clearSlot({
												waveIndex: args.waveIndex,
												slotIndex: args.slotIndex,
											});
											setRenderTick((x) => x + 1);
										}}
									/>
								) : (
									<div>Preparing planning...</div>
								)}

								<div style={{ marginTop: 12, opacity: 0.85 }}>
									Owned creatures (available {availableOwnedCreatureIds.length}{' '}
									/ {playerSelectedCreatures.length}):
								</div>
								<div className={styles.ownedTableWrap}>
									<table className={styles.ownedTable}>
										<thead>
											<tr>
												<th style={{ textAlign: 'left' }}>
													<button
														type="button"
														className={styles.ownedHeaderButton}
														onClick={() => onOwnedHeaderClick('name')}
														aria-label={`Sort by name${ownedSort.key === 'name' ? (ownedSort.dir === 'asc' ? ' (ascending)' : ' (descending)') : ''}`}
													>
														Name (drag){getOwnedSortLabel('name')}
													</button>
												</th>
												<th>
													<button
														type="button"
														className={styles.ownedHeaderButton}
														onClick={() => onOwnedHeaderClick('element')}
													>
														Element{getOwnedSortLabel('element')}
													</button>
												</th>
												<th>
													<button
														type="button"
														className={styles.ownedHeaderButton}
														onClick={() => onOwnedHeaderClick('behavior')}
													>
														Behavior{getOwnedSortLabel('behavior')}
													</button>
												</th>
												<th>
													<button
														type="button"
														className={styles.ownedHeaderButton}
														onClick={() => onOwnedHeaderClick('hp')}
													>
														HP{getOwnedSortLabel('hp')}
													</button>
												</th>
												<th>
													<button
														type="button"
														className={styles.ownedHeaderButton}
														onClick={() => onOwnedHeaderClick('atk')}
													>
														ATK{getOwnedSortLabel('atk')}
													</button>
												</th>
												<th>
													<button
														type="button"
														className={styles.ownedHeaderButton}
														onClick={() => onOwnedHeaderClick('def')}
													>
														DEF{getOwnedSortLabel('def')}
													</button>
												</th>
												<th>
													<button
														type="button"
														className={styles.ownedHeaderButton}
														onClick={() => onOwnedHeaderClick('atkSpeed')}
													>
														Atk speed{getOwnedSortLabel('atkSpeed')}
													</button>
												</th>
												<th>
													<button
														type="button"
														className={styles.ownedHeaderButton}
														onClick={() => onOwnedHeaderClick('moveSpeed')}
													>
														Move speed{getOwnedSortLabel('moveSpeed')}
													</button>
												</th>
											</tr>
										</thead>
										<tbody>
											{availableOwnedCreatureRows.map((row) => {
												const id = row.id;
												const isSelected = selectedCreatureId === id;
												return (
													<tr
														key={id}
														className={
															isSelected ? styles.ownedRowSelected : undefined
														}
														onMouseEnter={() => onCreatureHover(id, 'player')}
														onMouseLeave={() => onCreatureHover(null, null)}
													>
														<td style={{ textAlign: 'left' }}>
															<button
																type="button"
																draggable
																className={styles.ownedNameDrag}
																onDragStart={(e) => {
																	e.dataTransfer.setData(
																		'application/wargame-creature',
																		JSON.stringify({
																			creatureId: id,
																			source: 'pool',
																		}),
																	);
																	e.dataTransfer.effectAllowed = 'copy';
																}}
																onClick={() =>
																	setSelectedCreatureId((prev) =>
																		prev === id ? null : id,
																	)
																}
																style={{ color: getCreatureNameColor(id) }}
															>
																{getCreatureLabel(id)}
															</button>
														</td>
														<td>{row.element}</td>
														<td>{row.behavior}</td>
														<td>{row.hp}</td>
														<td>{row.atk}</td>
														<td>{row.def}</td>
														<td>{row.atkSpeedLabel}</td>
														<td>{row.moveSpeedLabel}</td>
													</tr>
												);
											})}
										</tbody>
									</table>
								</div>
								<div
									style={{
										marginTop: 10,
										padding: '10px 12px',
										borderRadius: 12,
										border: '1px dashed rgba(255,255,255,0.25)',
										opacity: 0.9,
									}}
									onDragOver={(e) => e.preventDefault()}
									onDrop={(e) => {
										const raw = e.dataTransfer.getData(
											'application/wargame-creature',
										);
										if (!raw || !planningController) return;
										try {
											const payload = JSON.parse(raw) as {
												creatureId: CreatureId;
												source: 'pool' | 'grid';
												waveIndex?: number;
												slotIndex?: 0 | 1;
											};
											if (payload.source === 'grid') {
												planningController.clearSlot({
													waveIndex: payload.waveIndex ?? 1,
													slotIndex: (payload.slotIndex ?? 0) as 0 | 1,
												});
												setRenderTick((x) => x + 1);
											}
										} catch {
											// ignore invalid drag payloads
										}
									}}
								>
									Drop here to remove from the grid
								</div>
								<div style={{ marginTop: 12, display: 'flex', gap: 10 }}>
									<Button
										onClick={() => void confirmPlan()}
										disabled={!canConfirm}
									>
										{confirmStatus === 'saving' ? 'Saving…' : 'Confirm plan'}
									</Button>
									{planningController && !planningController.isPlanValid() ? (
										<div style={{ opacity: 0.8 }}>
											Plan invalid: Wave 1 cannot be empty.
										</div>
									) : null}
									{confirmStatus === 'error' ? (
										<div style={{ opacity: 0.85 }}>Failed to confirm plan.</div>
									) : null}
								</div>
								{confirmStatus === 'error' && confirmError ? (
									<pre style={{ whiteSpace: 'pre-wrap', opacity: 0.75 }}>
										{String(confirmError)}
									</pre>
								) : null}
							</div>
							<div>
								{opponent.status === 'loading' ? (
									<div>Loading opponent plan...</div>
								) : opponent.status === 'error' ? (
									<div>
										<div style={{ marginBottom: 8 }}>
											Failed to load opponent plan.
										</div>
										<Button variant="secondary" onClick={opponent.reload}>
											Retry
										</Button>
									</div>
								) : opponent.data === null ? (
									<div style={{ opacity: 0.85 }}>
										<div style={{ fontWeight: 700, marginBottom: 6 }}>
											Opponent plan
										</div>
										<div>
											No stored opponent plans yet – this round you'll fight a
											mirror of your own plan.
										</div>
									</div>
								) : (
									<OpponentPlanPreview
										plan={opponent.data}
										getCreatureName={(id) =>
											creatureRepository.getById(id)?.name ?? id
										}
										getCreatureNameColor={getCreatureNameColor}
										onCreatureHover={(id, side) => onCreatureHover(id, side)}
									/>
								)}
							</div>
						</div>

						<div
							style={{
								padding: 12,
								borderRadius: 12,
								border: '1px solid rgba(255,255,255,0.14)',
								background: 'rgba(0,0,0,0.12)',
								height: 340,
								overflowY: 'auto',
							}}
						>
							<div style={{ fontWeight: 700, marginBottom: 8 }}>
								Creature stats
								{hoveredCreatureSide ? ` (${hoveredCreatureSide})` : ''}
							</div>
							{(() => {
								if (!hoveredCreatureId || !hoveredCreatureSide) {
									return (
										<div style={{ opacity: 0.75 }}>
											Hover a creature in either plan to see details. The last
											hovered creature stays here.
										</div>
									);
								}

								const base = creatureRepository.getById(hoveredCreatureId);
								if (!base) return null;

								const lvl =
									hoveredCreatureSide === 'player'
										? (playerStrengthenLevels[hoveredCreatureId] ?? 0)
										: (opponent.data?.creatureStrengthenLevels[
												hoveredCreatureId
											] ?? 0);

								return <CreatureCard creature={base} strengthenLevel={lvl} />;
							})()}
						</div>
					</div>
				) : phase === GamePhase.RoundBattle ? (
					<div style={{ display: 'grid', gap: 10 }}>
						{battleWinner
							? null
							: (() => {
									const simulation = waveController.getSimulation();
									return simulation ? (
										<div className={styles.battleArenaRow}>
											<BattleWaveTimerGutters simulation={simulation} />
											<div className={styles.battleArenaCenter}>
												<BattleFieldCanvas
													simulation={simulation}
													renderer={battleRenderer}
													onWinner={(w) => {
														setBattleWinner(w);
														setRenderTick((x) => x + 1);
													}}
												/>
											</div>
										</div>
									) : (
										<div style={{ opacity: 0.85 }}>Preparing battle…</div>
									);
								})()}
						{battleWinner ? (
							<div className={styles.roundResultPanel}>
								<div className={styles.roundResultTitle}>
									{battleWinner === 'player'
										? 'You win this round'
										: 'You lose this round'}
								</div>
								<Button onClick={endRoundAndContinue}>
									{willEndAfterThisRound
										? 'View final result'
										: 'Continue to next round'}
								</Button>
							</div>
						) : null}
						<div style={{ opacity: 0.7, fontSize: 12 }}>
							Battle started with plans: {battlePlayerPlan?.ownerName ?? '?'} vs{' '}
							{battleOpponentPlan?.ownerName ?? '?'}
						</div>
					</div>
				) : (
					<div style={{ opacity: 0.85 }}>Unknown phase: {phase}</div>
				)}
			</main>
		</div>
	);
}
