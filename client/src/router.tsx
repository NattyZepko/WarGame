import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AboutScreen } from './screens/AboutScreen';
import { GameScreen } from './screens/GameScreen';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { SettingsScreen } from './screens/SettingsScreen';

export function AppRouter() {
	return (
		<BrowserRouter>
			<Routes>
				<Route path="/" element={<MainMenuScreen />} />
				<Route path="/settings" element={<SettingsScreen />} />
				<Route path="/about" element={<AboutScreen />} />
				<Route path="/game" element={<GameScreen />} />
				<Route path="*" element={<Navigate to="/" replace />} />
			</Routes>
		</BrowserRouter>
	);
}
