import { useNavigate } from 'react-router-dom';

import { Button } from '../components/Button';
import styles from './Screen.module.css';

export function AboutScreen() {
	const navigate = useNavigate();

	return (
		<div className={styles.screen}>
			<h1 className={styles.title}>About</h1>
			<div className={styles.panel}>
				<p>A strategy arena game with a clean core/UI separation.</p>
				<Button onClick={() => navigate('/')}>Back</Button>
			</div>
		</div>
	);
}
