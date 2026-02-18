export class RoundController {
	public roundIndex: number = 1;

	nextRound() {
		this.roundIndex += 1;
	}
}
