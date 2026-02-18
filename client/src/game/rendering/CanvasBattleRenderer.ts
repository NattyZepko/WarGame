import { GameConfig } from '../core/GameConfig';
import type { BattleRenderer } from './BattleRenderer';

import type {
	BattleCreatureState,
	BattleState,
} from '../core/BattleSimulation';

export class CanvasBattleRenderer implements BattleRenderer {
	render(state: BattleState, ctx: CanvasRenderingContext2D): void {
		// Clear
		ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

		// Background
		ctx.fillStyle = '#121a33';
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
		ctx.strokeStyle = 'rgba(255,255,255,0.14)';
		ctx.strokeRect(8, 8, ctx.canvas.width - 16, ctx.canvas.height - 16);

		for (const c of state.playerCreatures) {
			this.drawCreature(ctx, c, 'rgba(255,80,80,0.85)', state.timeSeconds);
		}
		for (const c of state.opponentCreatures) {
			this.drawCreature(ctx, c, 'rgba(80,140,255,0.85)', state.timeSeconds);
		}

		// Projectiles (minimal)
		for (const p of state.projectiles) {
			const color = this.getElementColor(p.element);
			ctx.fillStyle = this.withAlpha(color, 0.9);
			ctx.beginPath();
			ctx.arc(p.position.x, p.position.y, 3, 0, Math.PI * 2);
			ctx.fill();
		}

		// Time constraint overlay
		if (!state.winner && state.timeSeconds >= GameConfig.enrageStartSeconds) {
			ctx.fillStyle = 'rgba(0,0,0,0.25)';
			ctx.fillRect(0, 0, ctx.canvas.width, 44);
			ctx.fillStyle = 'rgba(255,255,255,0.92)';
			ctx.font = '600 13px system-ui, sans-serif';
			ctx.fillText(
				'Creature will lose 10% of their HP every second due to time constraint',
				16,
				28,
			);
		}

		// Winner overlay (minimal)
		if (state.winner) {
			ctx.fillStyle = 'rgba(0,0,0,0.35)';
			ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
			ctx.fillStyle = 'rgba(255,255,255,0.9)';
			ctx.font = 'bold 18px system-ui, sans-serif';
			ctx.fillText(
				state.winner === 'player' ? 'You win' : 'Opponent wins',
				16,
				32,
			);
		}
	}

	private drawCreature(
		ctx: CanvasRenderingContext2D,
		creature: BattleCreatureState,
		sideOutline: string,
		nowSeconds: number,
	): void {
		const size = GameConfig.creatureSize;
		const half = size / 2;
		const x = creature.position.x;
		const y = creature.position.y;

		const fadeSeconds = GameConfig.deathFadeSeconds;
		const timeSinceDeath = creature.deathTimeSeconds
			? Math.max(0, nowSeconds - creature.deathTimeSeconds)
			: 0;
		const alpha = creature.isDead
			? Math.max(0, Math.min(1, 1 - timeSinceDeath / fadeSeconds))
			: 1;

		const fill = creature.isDead
			? 'rgba(160,160,160,1)'
			: this.getElementColor(creature.element);

		ctx.save();
		ctx.globalAlpha = alpha;
		ctx.translate(x, y);
		const scale = creature.isAttacking ? 1.08 : 1;
		ctx.scale(scale, scale);
		ctx.fillStyle = fill;
		ctx.strokeStyle = creature.isAttacking
			? 'rgba(255,255,255,0.9)'
			: creature.isDead
				? 'rgba(200,200,200,0.9)'
				: sideOutline;
		ctx.lineWidth = creature.isAttacking ? 3 : 2;

		// Attack perimeter ring (melee/aoe)
		this.drawAttackPerimeterRing(ctx, creature, nowSeconds);

		switch (creature.behavior) {
			case 'ranged': {
				ctx.beginPath();
				ctx.arc(0, 0, half, 0, Math.PI * 2);
				ctx.fill();
				ctx.stroke();
				break;
			}
			case 'aoe': {
				this.drawHexagon(ctx, half * 1.1);
				break;
			}
			case 'melee':
			default: {
				this.drawTriangle(ctx, half * 1.2);
				break;
			}
		}

		// Health bar (above)
		if (!creature.isDead && creature.currentHealth > 0) {
			const barW = GameConfig.healthBarWidth;
			const barH = GameConfig.healthBarHeight;
			const pct =
				creature.maxHealth <= 0
					? 0
					: Math.max(
							0,
							Math.min(1, creature.currentHealth / creature.maxHealth),
						);
			ctx.fillStyle = 'rgba(0,0,0,0.5)';
			ctx.fillRect(-barW / 2, -half - 10, barW, barH);
			ctx.fillStyle = pct > 0.5 ? '#38d46a' : pct > 0.2 ? '#f2d14a' : '#ff5b5b';
			ctx.fillRect(-barW / 2, -half - 10, barW * pct, barH);
		}
		ctx.restore();
	}

	private drawAttackPerimeterRing(
		ctx: CanvasRenderingContext2D,
		creature: BattleCreatureState,
		nowSeconds: number,
	): void {
		if (creature.isDead) return;
		if (creature.behavior !== 'melee' && creature.behavior !== 'aoe') return;
		if (!Number.isFinite(creature.lastAttackTimeSeconds)) return;

		const holdAfterAttackSeconds = 0.5;
		const showSeconds = GameConfig.attackFlashSeconds + holdAfterAttackSeconds;
		const age = nowSeconds - creature.lastAttackTimeSeconds;
		if (age < 0 || age > showSeconds) return;

		const t = Math.max(0, Math.min(1, age / showSeconds));
		const alpha = 0.9 * (1 - t);

		if (creature.behavior === 'melee') {
			// Small, white circle around the melee creature.
			const radius = Math.max(10, GameConfig.creatureSize * 0.85);
			ctx.save();
			ctx.lineWidth = 2;
			ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
			ctx.beginPath();
			ctx.arc(0, 0, radius, 0, Math.PI * 2);
			ctx.stroke();
			ctx.restore();
			return;
		}

		// AOE: circle is NOT centered on the caster. It's placed at the cast center.
		if (!creature.lastAoeCenter) return;
		ctx.save();
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.lineWidth = 2;
		const color = this.getElementColor(creature.element);
		ctx.strokeStyle = this.withAlpha(color, alpha);
		// Draw a line from the caster to the AOE circle.
		ctx.lineCap = 'round';
		ctx.beginPath();
		ctx.moveTo(creature.position.x, creature.position.y);
		ctx.lineTo(creature.lastAoeCenter.x, creature.lastAoeCenter.y);
		ctx.stroke();
		ctx.beginPath();
		ctx.arc(
			creature.lastAoeCenter.x,
			creature.lastAoeCenter.y,
			GameConfig.aoeRadius,
			0,
			Math.PI * 2,
		);
		ctx.stroke();
		ctx.restore();
	}

	private withAlpha(hexColor: string, alpha: number): string {
		const a = Math.max(0, Math.min(1, alpha));
		const hex = hexColor.replace('#', '').trim();
		if (!/^[0-9a-fA-F]{6}$/.test(hex)) return `rgba(255,255,255,${a})`;
		const r = Number.parseInt(hex.slice(0, 2), 16);
		const g = Number.parseInt(hex.slice(2, 4), 16);
		const b = Number.parseInt(hex.slice(4, 6), 16);
		return `rgba(${r},${g},${b},${a.toFixed(3)})`;
	}

	private drawTriangle(ctx: CanvasRenderingContext2D, r: number): void {
		ctx.beginPath();
		ctx.moveTo(0, -r);
		ctx.lineTo(r * 0.92, r * 0.72);
		ctx.lineTo(-r * 0.92, r * 0.72);
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
	}

	private drawHexagon(ctx: CanvasRenderingContext2D, r: number): void {
		ctx.beginPath();
		for (let i = 0; i < 6; i += 1) {
			const a = (Math.PI / 3) * i - Math.PI / 6;
			const x = Math.cos(a) * r;
			const y = Math.sin(a) * r;
			if (i === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
	}

	private getElementColor(element: string): string {
		switch (element) {
			case 'fire':
				return '#ff5b5b';
			case 'water':
				return '#4aa3ff';
			case 'electric':
				return '#ffd84a';
			case 'earth':
				return '#c18b5a';
			case 'wind':
				return '#4be28a';
			case 'ice':
				return '#a77bff';
			default:
				return '#e6e8ef';
		}
	}
}
