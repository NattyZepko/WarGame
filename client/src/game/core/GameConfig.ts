import { MovementSpeedCategory } from './types';

export const GameConfig = {
	totalRounds: 10,
	startingLives: 3,
	wavesPerRound: 4,
	slotsPerWave: 2,

	// Arena / rendering
	arenaWidth: 900,
	arenaHeight: 520,
	creatureSize: 24, // pixels (used by renderer)
	healthBarWidth: 28,
	healthBarHeight: 4,

	// Combat ranges (arena units ~= pixels)
	meleeRange: 52,
	rangedMinRange: 90,
	rangedMaxRange: 180,
	aoeMinRange: 80,
	aoeMaxRange: 140,
	aoeRadius: 52,

	// Movement
	moveSpeedByCategory: {
		[MovementSpeedCategory.Slow]: 44,
		[MovementSpeedCategory.Medium]: 62,
		[MovementSpeedCategory.Fast]: 86,
		[MovementSpeedCategory.VeryFast]: 112,
	},

	// Projectiles (minimal)
	projectileSpeed: 1500,
	projectileHitRadius: 14,

	// Visual debug cue
	attackFlashSeconds: 0.12,
	deathFadeSeconds: 2.0,
	waveSpawnIntervalSeconds: 5,
	enrageStartSeconds: 30,
	enrageMaxHealthDrainPerSecond: 0.1,
} as const;
