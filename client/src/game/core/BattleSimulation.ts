import { CreatureInstance } from './Creature';
import { GameConfig } from './GameConfig';

import type { CreatureBaseStats } from './Creature';
import type { RoundPlan } from './RoundPlan';
import type { BehaviorCategory, CreatureId, ElementType } from './types';

export type BattleWinner = 'player' | 'opponent';

export interface BattleCreatureState {
	id: CreatureId;
	name: string;
	behavior: BehaviorCategory;
	element: ElementType;
	position: { x: number; y: number };
	velocity: { x: number; y: number };
	currentHealth: number;
	maxHealth: number;
	isAttacking: boolean;
	lastAttackTimeSeconds: number;
	lastAoeCenter: { x: number; y: number } | null;
	isDead: boolean;
	deathTimeSeconds: number | null;
}

export interface BattleState {
	timeSeconds: number;
	playerNextWaveSecondsRemaining: number | null;
	opponentNextWaveSecondsRemaining: number | null;
	playerCreatures: BattleCreatureState[];
	opponentCreatures: BattleCreatureState[];
	projectiles: Array<{
		position: { x: number; y: number };
		element: ElementType;
	}>;
	winner: BattleWinner | null;
}

type Side = 'player' | 'opponent';

type Vec2 = { x: number; y: number };

type Projectile = {
	side: Side;
	position: Vec2;
	velocity: Vec2;
	damage: number;
	targetId: CreatureId;
	element: ElementType;
};

export class BattleSimulation {
	private timeSeconds = 0;
	private winner: BattleWinner | null = null;
	private hadAnyCreatures = false;

	private readonly player: CreatureInstance[] = [];
	private readonly opponent: CreatureInstance[] = [];
	private readonly projectiles: Projectile[] = [];

	private readonly spawnedPlayerWaveIndices = new Set<number>();
	private readonly spawnedOpponentWaveIndices = new Set<number>();

	private nextPlayerWaveIndex = 1;
	private nextOpponentWaveIndex = 1;
	private nextPlayerWaveSpawnAtSeconds = 0;
	private nextOpponentWaveSpawnAtSeconds = 0;

	constructor(
		private readonly playerPlan: RoundPlan,
		private readonly opponentPlan: RoundPlan,
		private readonly config: typeof GameConfig,
		private readonly creatureLookup: (id: CreatureId) => CreatureBaseStats,
	) {
		this.spawnWavesIfNeeded();
		this.checkWinner();
	}

	step(deltaSeconds: number): void {
		if (this.winner) return;
		const dt = Number.isFinite(deltaSeconds)
			? Math.min(0.05, Math.max(0, deltaSeconds))
			: 0;

		this.timeSeconds += dt;
		this.spawnWavesIfNeeded();

		this.stepSide({ side: 'player', dt });
		this.stepSide({ side: 'opponent', dt });
		this.stepProjectiles(dt);
		this.applyTimeConstraint(dt);
		this.pruneDeadCreatures();
		// If a side gets wiped and has a wave ready, spawn it immediately.
		this.spawnWavesIfNeeded();

		this.checkWinner();
	}

	private applyTimeConstraint(dt: number): void {
		if (dt <= 0) return;
		if (this.timeSeconds < this.config.enrageStartSeconds) return;
		if (this.winner) return;

		const drainPerSecond = this.config.enrageMaxHealthDrainPerSecond;
		if (drainPerSecond <= 0) return;

		const drainSide = (side: CreatureInstance[]) => {
			for (const creature of side) {
				if (creature.isDead) continue;
				const amount = creature.maxHealth * drainPerSecond * dt;
				if (amount <= 0) continue;
				this.applyDamage(creature, amount);
			}
		};

		drainSide(this.player);
		drainSide(this.opponent);
	}

	getState(): BattleState {
		return {
			timeSeconds: this.timeSeconds,
			playerNextWaveSecondsRemaining:
				this.getNextWaveSecondsRemaining('player'),
			opponentNextWaveSecondsRemaining:
				this.getNextWaveSecondsRemaining('opponent'),
			playerCreatures: this.player.map((c) => this.toState(c)),
			opponentCreatures: this.opponent.map((c) => this.toState(c)),
			projectiles: this.projectiles.map((p) => ({
				position: { x: p.position.x, y: p.position.y },
				element: p.element,
			})),
			winner: this.winner,
		};
	}

	private getNextWaveSecondsRemaining(side: Side): number | null {
		const nextIndex =
			side === 'player' ? this.nextPlayerWaveIndex : this.nextOpponentWaveIndex;
		if (nextIndex > this.config.wavesPerRound) return null;

		const nextAt =
			side === 'player'
				? this.nextPlayerWaveSpawnAtSeconds
				: this.nextOpponentWaveSpawnAtSeconds;
		return Math.max(0, nextAt - this.timeSeconds);
	}

	private toState(c: CreatureInstance): BattleCreatureState {
		return {
			id: c.id,
			name: c.name,
			behavior: c.behavior,
			element: c.element,
			position: { x: c.position.x, y: c.position.y },
			velocity: { x: c.velocity.x, y: c.velocity.y },
			currentHealth: c.currentHealth,
			maxHealth: c.maxHealth,
			isAttacking:
				this.timeSeconds - c.lastAttackTime <= this.config.attackFlashSeconds,
			lastAttackTimeSeconds: c.lastAttackTime,
			lastAoeCenter: c.lastAoeCenter
				? { x: c.lastAoeCenter.x, y: c.lastAoeCenter.y }
				: null,
			isDead: c.isDead,
			deathTimeSeconds: c.deathTimeSeconds,
		};
	}

	private stepSide(args: { side: Side; dt: number }): void {
		const allies = args.side === 'player' ? this.player : this.opponent;
		const enemies = args.side === 'player' ? this.opponent : this.player;
		for (const creature of allies) {
			if (creature.isDead) {
				creature.velocity = { x: 0, y: 0 };
				continue;
			}

			const target = this.findNearestEnemy(creature, enemies);
			if (!target) {
				creature.velocity = { x: 0, y: 0 };
				continue;
			}

			const delta = this.sub(target.position, creature.position);
			const distance = this.length(delta);
			const toward =
				distance <= 1e-6 ? { x: 0, y: 0 } : this.scale(delta, 1 / distance);
			const away = this.scale(toward, -1);

			// Attacking does not "root" the unit; ranged/AOE should keep moving.
			this.tryAttack({
				attacker: creature,
				enemies,
				target,
				distance,
			});

			const baseSpeed = this.getMoveSpeed(creature);
			const steer = this.getSteeringVector({
				creature,
				allies,
				enemies,
				targetDistance: distance,
				toward,
				away,
				side: args.side,
			});

			if (this.length(steer) <= 1e-6) {
				creature.velocity = { x: 0, y: 0 };
				continue;
			}
			const dir = this.normalize(steer);
			const speed = baseSpeed * this.getBehaviorSpeedFactor(creature.behavior);
			const moveDist = speed * args.dt;
			creature.velocity = this.scale(dir, speed);
			this.moveCreature(creature, this.scale(dir, moveDist));
		}
	}

	private getBehaviorSpeedFactor(behavior: BehaviorCategory): number {
		switch (behavior) {
			case 'melee':
				return 1.0;
			case 'ranged':
				return 0.95;
			case 'aoe':
				return 0.9;
			default:
				return 1.0;
		}
	}

	private getSteeringVector(args: {
		creature: CreatureInstance;
		allies: CreatureInstance[];
		enemies: CreatureInstance[];
		targetDistance: number;
		toward: Vec2;
		away: Vec2;
		side: Side;
	}): Vec2 {
		const { creature, targetDistance, toward, away } = args;
		const sep = this.computeSeparationVector(
			creature,
			args.allies,
			args.enemies,
		);

		// If direction is undefined (same position), separation is all we can do.
		if (this.length(toward) <= 1e-6) return sep;

		switch (creature.behavior) {
			case 'melee': {
				// Melee wants to stick close.
				const prefer = Math.max(8, this.config.meleeRange * 0.85);
				if (targetDistance > prefer) {
					// Close distance; keep some spacing from allies.
					return this.add(toward, this.scale(sep, 1.4));
				}
				// Already close enough: mostly hold position, gently de-stack.
				return this.scale(sep, 1.6);
			}
			case 'ranged': {
				return this.getKitingSteer({
					creature,
					targetDistance,
					bandMin: this.config.rangedMinRange,
					bandMax: this.config.rangedMaxRange * 0.92,
					toward,
					away,
					sep,
					side: args.side,
				});
			}
			case 'aoe': {
				return this.getKitingSteer({
					creature,
					targetDistance,
					bandMin: this.config.aoeMinRange,
					bandMax: this.config.aoeMaxRange * 0.92,
					toward,
					away,
					sep,
					side: args.side,
				});
			}
			default:
				return this.add(toward, this.scale(sep, 1.2));
		}
	}

	private getKitingSteer(args: {
		creature: CreatureInstance;
		targetDistance: number;
		bandMin: number;
		bandMax: number;
		toward: Vec2;
		away: Vec2;
		sep: Vec2;
		side: Side;
	}): Vec2 {
		const bandMin = Math.max(0, args.bandMin);
		const bandMax = Math.max(bandMin + 1, args.bandMax);
		const d = args.targetDistance;

		// Too far: approach.
		if (d > bandMax) {
			return this.add(args.toward, this.scale(args.sep, 1.2));
		}
		// Too close: retreat.
		if (d < bandMin) {
			return this.add(args.away, this.scale(args.sep, 1.0));
		}

		// In the "sweet spot": strafe while maintaining distance.
		const ideal = (bandMin + bandMax) / 2;
		const span = Math.max(1, bandMax - bandMin);
		const radialError = (d - ideal) / span; // <0 => too close, >0 => too far
		const radial = this.scale(args.toward, this.clamp(radialError, -1, 1));

		const strafeSign = this.getStrafeSign(args.creature.id, args.side);
		const strafe = this.scale(this.perp(args.toward), strafeSign);

		// Separation prevents "piling" and helps keep motion interesting.
		return this.add(
			this.add(this.scale(strafe, 0.95), this.scale(radial, 0.7)),
			this.scale(args.sep, 1.5),
		);
	}

	private computeSeparationVector(
		creature: CreatureInstance,
		allies: CreatureInstance[],
		enemies: CreatureInstance[],
	): Vec2 {
		let push: Vec2 = { x: 0, y: 0 };
		const allyRadius = this.config.creatureSize * 2.2;
		const enemyRadius = this.config.creatureSize * 1.1;

		for (const other of allies) {
			if (other === creature || other.isDead) continue;
			const d = this.sub(creature.position, other.position);
			const dist = this.length(d);
			if (dist <= 1e-6 || dist >= allyRadius) continue;
			const t = (allyRadius - dist) / allyRadius;
			push = this.add(push, this.scale(d, (1 / dist) * t));
		}

		// Very small push vs enemies to avoid complete overlap (especially ranged).
		for (const other of enemies) {
			if (other.isDead) continue;
			const d = this.sub(creature.position, other.position);
			const dist = this.length(d);
			if (dist <= 1e-6 || dist >= enemyRadius) continue;
			const t = (enemyRadius - dist) / enemyRadius;
			push = this.add(push, this.scale(d, (1 / dist) * t * 0.45));
		}

		return push;
	}

	private perp(v: Vec2): Vec2 {
		return { x: -v.y, y: v.x };
	}

	private normalize(v: Vec2): Vec2 {
		const len = this.length(v);
		if (len <= 1e-6) return { x: 0, y: 0 };
		return this.scale(v, 1 / len);
	}

	private getStrafeSign(id: string, side: Side): 1 | -1 {
		// Stable per-creature strafe direction so everyone doesn't orbit identically.
		let hash = 0;
		for (let i = 0; i < id.length; i += 1) {
			hash = (hash * 31 + id.charCodeAt(i)) | 0;
		}
		if (side === 'opponent') hash = ~hash;
		return (hash & 1) === 0 ? 1 : -1;
	}

	private tryAttack(args: {
		attacker: CreatureInstance;
		enemies: CreatureInstance[];
		target: CreatureInstance;
		distance: number;
	}): boolean {
		const attacker = args.attacker;
		const now = this.timeSeconds;
		const timeSinceLast = now - attacker.lastAttackTime;
		if (timeSinceLast < attacker.attackCooldownSeconds) return false;

		switch (attacker.behavior) {
			case 'melee': {
				if (args.distance > this.config.meleeRange) return false;
				for (const enemy of args.enemies) {
					if (enemy.isDead) continue;
					const d = this.length(this.sub(enemy.position, attacker.position));
					if (d <= this.config.meleeRange) {
						this.applyDamage(enemy, this.computeDamage(attacker, enemy));
					}
				}
				attacker.lastAttackTime = now;
				return true;
			}
			case 'ranged': {
				// No retreating: ranged can fire as long as target is within max range.
				if (args.distance > this.config.rangedMaxRange) return false;
				this.spawnProjectile({ attacker, target: args.target });
				attacker.lastAttackTime = now;
				return true;
			}
			case 'aoe': {
				// No retreating: AOE can cast as long as target is within max range.
				if (args.distance > this.config.aoeMaxRange) return false;

				// Place the AOE circle away from the caster (snapshotted at cast time).
				const center = {
					x: args.target.position.x,
					y: args.target.position.y,
				};
				attacker.lastAoeCenter = center;

				for (const enemy of args.enemies) {
					if (enemy.isDead) continue;
					const d = this.length(this.sub(enemy.position, center));
					if (d <= this.config.aoeRadius) {
						this.applyDamage(enemy, this.computeDamage(attacker, enemy));
					}
				}
				attacker.lastAttackTime = now;
				return true;
			}
			default:
		}

		return false;
	}

	private spawnProjectile(args: {
		attacker: CreatureInstance;
		target: CreatureInstance;
	}): void {
		const start = { x: args.attacker.position.x, y: args.attacker.position.y };
		const toTarget = this.sub(args.target.position, start);
		const dist = this.length(toTarget);
		const dir = dist <= 1e-6 ? { x: 1, y: 0 } : this.scale(toTarget, 1 / dist);
		this.projectiles.push({
			side: this.player.includes(args.attacker) ? 'player' : 'opponent',
			position: start,
			velocity: this.scale(dir, this.config.projectileSpeed),
			damage: this.computeDamage(args.attacker, args.target),
			targetId: args.target.id,
			element: args.attacker.element,
		});
	}

	private stepProjectiles(dt: number): void {
		for (let i = this.projectiles.length - 1; i >= 0; i--) {
			const p = this.projectiles[i]!;
			p.position = this.add(p.position, this.scale(p.velocity, dt));

			const enemies = p.side === 'player' ? this.opponent : this.player;
			const target = enemies.find((e) => e.id === p.targetId);
			if (!target || target.isDead) {
				this.projectiles.splice(i, 1);
				continue;
			}

			const d = this.length(this.sub(target.position, p.position));
			if (d <= this.config.projectileHitRadius) {
				this.applyDamage(target, p.damage);
				this.projectiles.splice(i, 1);
				continue;
			}

			// Remove if it flies out of arena bounds.
			if (
				p.position.x < -50 ||
				p.position.x > this.config.arenaWidth + 50 ||
				p.position.y < -50 ||
				p.position.y > this.config.arenaHeight + 50
			) {
				this.projectiles.splice(i, 1);
			}
		}
	}

	private applyDamage(target: CreatureInstance, amount: number): void {
		const wasDead = target.isDead;
		target.takeDamage(amount);
		if (!wasDead && target.isDead) {
			target.velocity = { x: 0, y: 0 };
			target.deathTimeSeconds = this.timeSeconds;
		}
	}

	private pruneDeadCreatures(): void {
		const fadeSeconds = this.config.deathFadeSeconds;
		const now = this.timeSeconds;
		const shouldRemove = (c: CreatureInstance) => {
			if (!c.isDead) return false;
			if (c.deathTimeSeconds === null) c.deathTimeSeconds = now;
			return now - c.deathTimeSeconds >= fadeSeconds;
		};

		for (let i = this.player.length - 1; i >= 0; i--) {
			if (shouldRemove(this.player[i]!)) this.player.splice(i, 1);
		}
		for (let i = this.opponent.length - 1; i >= 0; i--) {
			if (shouldRemove(this.opponent[i]!)) this.opponent.splice(i, 1);
		}
	}

	private findNearestEnemy(
		creature: CreatureInstance,
		enemies: CreatureInstance[],
	): CreatureInstance | null {
		let best: CreatureInstance | null = null;
		let bestDist2 = Infinity;
		for (const enemy of enemies) {
			if (enemy.isDead) continue;
			const dx = enemy.position.x - creature.position.x;
			const dy = enemy.position.y - creature.position.y;
			const d2 = dx * dx + dy * dy;
			if (d2 < bestDist2) {
				bestDist2 = d2;
				best = enemy;
			}
		}
		return best;
	}

	private getMoveSpeed(creature: CreatureInstance): number {
		// CreatureInstance stores baseMovementSpeed category; map via config.
		const category = creature.baseMovementSpeed;
		return this.config.moveSpeedByCategory[category] ?? 62;
	}

	private moveCreature(creature: CreatureInstance, delta: Vec2): void {
		const next = this.add(creature.position, delta);
		const half = this.config.creatureSize / 2;
		creature.position = {
			x: this.clamp(next.x, half, this.config.arenaWidth - half),
			y: this.clamp(next.y, half, this.config.arenaHeight - half),
		};
	}

	private computeDamage(
		attacker: CreatureInstance,
		defender: CreatureInstance,
	): number {
		// Simple tuning: keep fights moving without being too bursty.
		const raw = attacker.attack * 2 - Math.floor(defender.defense * 0.75);
		return Math.max(2, raw);
	}

	private add(a: Vec2, b: Vec2): Vec2 {
		return { x: a.x + b.x, y: a.y + b.y };
	}

	private sub(a: Vec2, b: Vec2): Vec2 {
		return { x: a.x - b.x, y: a.y - b.y };
	}

	private scale(v: Vec2, s: number): Vec2 {
		return { x: v.x * s, y: v.y * s };
	}

	private length(v: Vec2): number {
		return Math.hypot(v.x, v.y);
	}

	private spawnWavesIfNeeded(): void {
		const interval = this.config.waveSpawnIntervalSeconds;
		this.spawnSideWavesIfNeeded({ side: 'player', intervalSeconds: interval });
		this.spawnSideWavesIfNeeded({
			side: 'opponent',
			intervalSeconds: interval,
		});
	}

	private spawnSideWavesIfNeeded(args: {
		side: Side;
		intervalSeconds: number;
	}): void {
		const spawnedSet =
			args.side === 'player'
				? this.spawnedPlayerWaveIndices
				: this.spawnedOpponentWaveIndices;
		const allies = args.side === 'player' ? this.player : this.opponent;

		let nextWaveIndex =
			args.side === 'player'
				? this.nextPlayerWaveIndex
				: this.nextOpponentWaveIndex;
		let nextWaveSpawnAtSeconds =
			args.side === 'player'
				? this.nextPlayerWaveSpawnAtSeconds
				: this.nextOpponentWaveSpawnAtSeconds;

		if (nextWaveIndex > this.config.wavesPerRound) return;

		// If the board is wiped AND the next scheduled wave has creatures,
		// deploy it immediately and restart this side's timer.
		const anyAlive = allies.some((c) => !c.isDead);
		if (!anyAlive && this.waveIndexHasCreatures(args.side, nextWaveIndex)) {
			if (!spawnedSet.has(nextWaveIndex)) {
				const spawned = this.spawnWaveForSide({
					side: args.side,
					waveIndex: nextWaveIndex,
				});
				spawnedSet.add(nextWaveIndex);
				if (spawned > 0) this.hadAnyCreatures = true;
			}
			nextWaveIndex += 1;
			nextWaveSpawnAtSeconds = this.timeSeconds + args.intervalSeconds;
		}

		// Normal timed spawn (per-side timer; can drift if early spawns happen)
		if (nextWaveIndex <= this.config.wavesPerRound) {
			if (this.timeSeconds >= nextWaveSpawnAtSeconds) {
				if (!spawnedSet.has(nextWaveIndex)) {
					const spawned = this.spawnWaveForSide({
						side: args.side,
						waveIndex: nextWaveIndex,
					});
					spawnedSet.add(nextWaveIndex);
					if (spawned > 0) this.hadAnyCreatures = true;
				}
				nextWaveIndex += 1;
				nextWaveSpawnAtSeconds = this.timeSeconds + args.intervalSeconds;
			}
		}

		if (args.side === 'player') {
			this.nextPlayerWaveIndex = nextWaveIndex;
			this.nextPlayerWaveSpawnAtSeconds = nextWaveSpawnAtSeconds;
		} else {
			this.nextOpponentWaveIndex = nextWaveIndex;
			this.nextOpponentWaveSpawnAtSeconds = nextWaveSpawnAtSeconds;
		}
	}

	private waveIndexHasCreatures(side: Side, waveIndex: number): boolean {
		const plan = side === 'player' ? this.playerPlan : this.opponentPlan;
		const wave = plan.waves.find((w) => w.index === waveIndex);
		if (!wave) return false;
		return wave.slots.some((s) => s.creatureId !== null);
	}

	private spawnWaveForSide(args: { waveIndex: number; side: Side }): number {
		const plan = args.side === 'player' ? this.playerPlan : this.opponentPlan;
		const wave = plan.waves.find((w) => w.index === args.waveIndex);
		if (!wave) return 0;

		const ids = wave.slots
			.map((s) => s.creatureId)
			.filter((id): id is CreatureId => Boolean(id));
		if (ids.length === 0) return 0;

		const xBase =
			args.side === 'player'
				? this.config.arenaWidth * 0.22
				: this.config.arenaWidth * 0.78;
		// Spread waves vertically across the arena (distinct bands per wave)
		const bandCenter =
			this.config.arenaHeight *
			((args.waveIndex - 0.5) / this.config.wavesPerRound);
		const spacing = this.config.creatureSize * 1.8;

		let spawned = 0;
		ids.forEach((id, index) => {
			const base = this.creatureLookup(id);
			const strengthen = plan.creatureStrengthenLevels[id] ?? 0;
			const creature = new CreatureInstance(base, strengthen);
			creature.position = {
				x: xBase,
				y: this.clamp(
					bandCenter + (index - (ids.length - 1) / 2) * spacing,
					this.config.creatureSize,
					this.config.arenaHeight - this.config.creatureSize,
				),
			};

			if (args.side === 'player') this.player.push(creature);
			else this.opponent.push(creature);
			spawned += 1;
		});
		return spawned;
	}

	private checkWinner(): void {
		if (this.winner) return;

		const playerAlive = this.player.some((c) => !c.isDead);
		const opponentAlive = this.opponent.some((c) => !c.isDead);

		// Critical guard: don't instantly end a battle that never spawned anything.
		if (!this.hadAnyCreatures && !playerAlive && !opponentAlive) {
			return;
		}

		const playerCanStillSpawn = this.sideHasUnspawnedCreatures('player');
		const opponentCanStillSpawn = this.sideHasUnspawnedCreatures('opponent');

		// Don't end early if a side has future waves scheduled.
		if (!playerAlive && playerCanStillSpawn) return;
		if (!opponentAlive && opponentCanStillSpawn) return;

		if (!playerAlive && opponentAlive) this.winner = 'opponent';
		else if (playerAlive && !opponentAlive) this.winner = 'player';
		else if (!playerAlive && !opponentAlive && this.hadAnyCreatures)
			this.winner = 'opponent';
	}

	private sideHasUnspawnedCreatures(side: Side): boolean {
		const plan = side === 'player' ? this.playerPlan : this.opponentPlan;
		const spawned =
			side === 'player'
				? this.spawnedPlayerWaveIndices
				: this.spawnedOpponentWaveIndices;
		for (const wave of plan.waves) {
			if (spawned.has(wave.index)) continue;
			if (wave.slots.some((s) => s.creatureId !== null)) return true;
		}
		return false;
	}

	private clamp(value: number, min: number, max: number): number {
		return Math.max(min, Math.min(max, value));
	}
}
