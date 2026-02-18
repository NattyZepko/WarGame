import { createContext, useContext } from 'react';

import type { GameServices } from './GameServices';

const GameServicesContext = createContext<GameServices | null>(null);

export function GameServicesProvider(props: {
	services: GameServices;
	children: React.ReactNode;
}) {
	return (
		<GameServicesContext.Provider value={props.services}>
			{props.children}
		</GameServicesContext.Provider>
	);
}

export function useGameServices(): GameServices {
	const ctx = useContext(GameServicesContext);
	if (!ctx) {
		throw new Error('GameServicesProvider is missing');
	}
	return ctx;
}
