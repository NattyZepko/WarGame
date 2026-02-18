import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

import { GameBoot } from './game/services/GameBoot';
import { createGameServices } from './game/services/GameServices';
import { GameServicesProvider } from './game/services/GameServicesContext';

const services = createGameServices();

createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<GameServicesProvider services={services}>
			<GameBoot>
				<App />
			</GameBoot>
		</GameServicesProvider>
	</StrictMode>,
);
