import { useNavigate } from 'react-router-dom';

import { Button } from '../components/Button';
import styles from './Screen.module.css';

export function SettingsScreen() {
	const navigate = useNavigate();

	return (
		<div className={styles.screen}>
			<h1 className={styles.title}>Settings</h1>
			<div className={styles.panel}>
				<p>Settings will be added later.</p>
				<Button onClick={() => navigate('/')}>Back</Button>
			</div>
		</div>
	);
}
