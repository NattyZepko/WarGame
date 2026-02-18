import styles from './PlayerNameBanner.module.css';

export interface PlayerNameBannerProps {
	playerName: string;
	opponentName: string;
}

export function PlayerNameBanner({
	playerName,
	opponentName,
}: PlayerNameBannerProps) {
	return (
		<div className={styles.row}>
			<div className={styles.player}>{playerName}</div>
			<div className={styles.spacer} />
			<div className={styles.opponent}>{opponentName}</div>
		</div>
	);
}
