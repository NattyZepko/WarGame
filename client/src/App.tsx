import styles from './App.module.css';
import { AppRouter } from './router';

export default function App() {
	return (
		<div className={styles.app}>
			<div className={styles.container}>
				<AppRouter />
			</div>
		</div>
	);
}
