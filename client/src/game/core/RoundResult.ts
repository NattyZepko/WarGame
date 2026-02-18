export enum RoundOutcome {
	PlayerWin = 'player-win',
	PlayerLose = 'player-lose',
}

export interface RoundResult {
	roundIndex: number;
	outcome: RoundOutcome;
	playerLivesRemaining: number;
}
