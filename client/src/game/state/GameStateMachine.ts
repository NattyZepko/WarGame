import { RoundOutcome } from '../core/RoundResult';

import type { RoundResult } from '../core/RoundResult';
import type { CreatureId, StrengthenLevel } from '../core/types';

export enum GamePhase {
	EnterName = 'enter-name',
	MainMenu = 'main-menu',
	RoundSelection = 'round-selection',
	RoundPlanning = 'round-planning',
	RoundBattle = 'round-battle',
	GameOver = 'game-over',
}

export interface GameSessionState {
	playerName: string;
	currentRoundIndex: number; // 1 to 10
	livesRemaining: number; // starts at 3
	roundResults: RoundResult[];
	ownedCreatureIds: CreatureId[];
	ownedCreatureStrengthenLevels: Record<CreatureId, StrengthenLevel>;
}

export class GameStateMachine {
	private state: GameSessionState | null = null;
	private phase: GamePhase = GamePhase.EnterName;

	startNewSession(playerName: string): void {
		this.state = {
			playerName,
			currentRoundIndex: 1,
			livesRemaining: 3,
			roundResults: [],
			ownedCreatureIds: [],
			ownedCreatureStrengthenLevels: {},
		};
		this.phase = GamePhase.MainMenu;
	}

	getOwnedCreatureIds(): CreatureId[] {
		return [...(this.state?.ownedCreatureIds ?? [])];
	}

	getOwnedCreatureStrengthenLevels(): Record<CreatureId, StrengthenLevel> {
		return { ...(this.state?.ownedCreatureStrengthenLevels ?? {}) };
	}

	setOwnedCreatures(args: {
		ownedCreatureIds: CreatureId[];
		ownedCreatureStrengthenLevels: Record<CreatureId, StrengthenLevel>;
	}): void {
		if (!this.state) {
			throw new Error('Cannot set owned creatures without an active session');
		}
		this.state.ownedCreatureIds = [...args.ownedCreatureIds];
		this.state.ownedCreatureStrengthenLevels = {
			...args.ownedCreatureStrengthenLevels,
		};
	}

	goToMainMenu(): void {
		this.phase = GamePhase.MainMenu;
	}

	startRound(roundIndex: number): void {
		if (!this.state) {
			throw new Error('Cannot start round without an active session');
		}
		this.state.currentRoundIndex = roundIndex;
		this.phase = GamePhase.RoundSelection;
	}

	moveToPlanningPhase(args: { selectionComplete: boolean }): void {
		if (!this.state) {
			throw new Error('Cannot enter planning phase without an active session');
		}
		if (this.phase !== GamePhase.RoundSelection) {
			throw new Error(
				`Invalid phase transition: ${this.phase} → ${GamePhase.RoundPlanning}`,
			);
		}
		if (!args.selectionComplete) {
			throw new Error('Cannot enter planning phase: selection not complete');
		}
		this.phase = GamePhase.RoundPlanning;
	}

	moveToBattlePhase(args: { planValid: boolean }): void {
		if (!this.state) {
			throw new Error('Cannot enter battle phase without an active session');
		}
		if (this.phase !== GamePhase.RoundPlanning) {
			throw new Error(
				`Invalid phase transition: ${this.phase} → ${GamePhase.RoundBattle}`,
			);
		}
		if (!args.planValid) {
			throw new Error('Cannot enter battle phase: plan is not valid');
		}
		this.phase = GamePhase.RoundBattle;
	}

	finishRound(result: RoundResult): void {
		if (!this.state) return;

		this.state.roundResults.push(result);
		this.state.livesRemaining = result.playerLivesRemaining;

		if (this.state.livesRemaining <= 0 || this.state.currentRoundIndex >= 10) {
			this.phase = GamePhase.GameOver;
		} else {
			this.state.currentRoundIndex += 1;
			this.phase = GamePhase.RoundSelection;
		}
	}

	onRoundEnd(outcome: RoundOutcome): void {
		if (!this.state) {
			throw new Error('Cannot end round without an active session');
		}
		if (this.phase !== GamePhase.RoundBattle) {
			throw new Error('Cannot end round: not currently in battle phase');
		}

		const currentLives = this.state.livesRemaining;
		const nextLives =
			outcome === RoundOutcome.PlayerLose
				? Math.max(0, currentLives - 1)
				: currentLives;

		this.finishRound({
			roundIndex: this.state.currentRoundIndex,
			outcome,
			playerLivesRemaining: nextLives,
		});
	}

	canStartNextRound(): boolean {
		if (!this.state) return false;
		return this.state.livesRemaining > 0 && this.state.currentRoundIndex < 10;
	}

	isGameOver(): boolean {
		return this.phase === GamePhase.GameOver;
	}

	getCurrentRoundIndex(): number {
		return this.state?.currentRoundIndex ?? 1;
	}

	getLivesRemaining(): number {
		return this.state?.livesRemaining ?? 0;
	}

	getPhase(): GamePhase {
		return this.phase;
	}

	getState(): GameSessionState | null {
		return this.state;
	}
}
