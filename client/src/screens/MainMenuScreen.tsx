import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Button } from '../components/Button';
import { PlayerNameBanner } from '../components/PlayerNameBanner';
import { useGameServices } from '../game/services/GameServicesContext';
import styles from './Screen.module.css';

export function MainMenuScreen() {
	const navigate = useNavigate();
	const { gameStateMachine } = useGameServices();
	const [playerName, setPlayerName] = useState('Player');

	const startGame = () => {
		try {
			localStorage.setItem('wargame.playerName', playerName);
		} catch {
			// ignore storage failures
		}

		gameStateMachine.startNewSession(playerName);
		gameStateMachine.startRound(1);
		navigate('/game');
	};

	return (
		<div className={styles.screen}>
			<PlayerNameBanner playerName={playerName} opponentName={''} />
			<h1 className={styles.title}>Browser Strategy Arena</h1>

			<div className={styles.panel}>
				<label className={styles.label}>
					Your name
					<input
						className={styles.input}
						value={playerName}
						onChange={(e) => setPlayerName(e.target.value)}
						placeholder="Enter a name"
					/>
				</label>

				<div className={styles.actions}>
					<Button onClick={startGame}>Start</Button>
					<Button variant="secondary" onClick={() => navigate('/settings')}>
						Settings
					</Button>
					<Button variant="secondary" onClick={() => navigate('/about')}>
						About
					</Button>
				</div>
			</div>
		</div>
	);
}
