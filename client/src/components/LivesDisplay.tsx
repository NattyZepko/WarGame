export interface LivesDisplayProps {
	lives: number;
	variant?: 'default' | 'compact';
}

export function LivesDisplay({
	lives,
	variant = 'default',
}: LivesDisplayProps) {
	const safe = Math.max(0, Math.floor(lives));
	if (variant === 'compact') {
		return (
			<div aria-label={`Lives: ${safe}`} style={{ fontSize: 14 }}>
				<span style={{ letterSpacing: 1.5 }}>{'♥'.repeat(safe)}</span>
				<span style={{ opacity: 0.6, marginLeft: 6, fontSize: 11 }}>
					({safe})
				</span>
			</div>
		);
	}
	return (
		<div>
			<div style={{ fontWeight: 700, marginBottom: 4 }}>Lives</div>
			<div style={{ fontSize: 18, letterSpacing: 2 }}>
				{'♥'.repeat(safe)}
				<span style={{ opacity: 0.6, marginLeft: 8, fontSize: 12 }}>
					({safe})
				</span>
			</div>
		</div>
	);
}
