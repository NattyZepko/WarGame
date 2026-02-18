import { useCallback, useEffect, useState } from 'react';

import { useGameServices } from './GameServicesContext';

type BootStatus = 'loading' | 'ready' | 'error';

export function GameBoot(props: { children: React.ReactNode }) {
	const { creatureRepository } = useGameServices();
	const [status, setStatus] = useState<BootStatus>('loading');
	const [error, setError] = useState<unknown>(null);

	const runLoad = useCallback(async () => {
		setStatus('loading');
		setError(null);
		await creatureRepository.load();
		setStatus('ready');
	}, [creatureRepository]);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				await creatureRepository.load();
				if (!cancelled) setStatus('ready');
			} catch (e) {
				if (!cancelled) {
					setError(e);
					setStatus('error');
				}
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [creatureRepository]);

	if (status === 'loading') {
		return <div style={{ padding: 24 }}>Loading…</div>;
	}

	if (status === 'error') {
		return (
			<div style={{ padding: 24 }}>
				<div style={{ marginBottom: 12 }}>Failed to load game data.</div>
				<pre style={{ whiteSpace: 'pre-wrap', opacity: 0.8 }}>
					{String(error)}
				</pre>
				<button onClick={() => void runLoad()}>Retry</button>
			</div>
		);
	}

	return <>{props.children}</>;
}
