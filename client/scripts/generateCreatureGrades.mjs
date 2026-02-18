import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('src/data');

function clamp(n, min, max) {
	return Math.max(min, Math.min(max, n));
}

// Simple seeded RNG for stable outputs.
function makeRng(seed) {
	let s = seed >>> 0;
	return () => {
		// LCG
		s = (1664525 * s + 1013904223) >>> 0;
		return s / 0xffffffff;
	};
}

function pick(rng, arr) {
	return arr[Math.floor(rng() * arr.length)];
}

const ELEMENTS = ['fire', 'water', 'electric', 'earth', 'wind', 'ice'];
const BEHAVIORS = ['melee', 'ranged', 'aoe'];
const ATTACK_SPEEDS = ['slow', 'medium', 'fast', 'very-fast'];
const MOVE_SPEEDS = ['slow', 'medium', 'fast', 'very-fast'];

const BEHAVIOR_TENDENCY = {
	// 80% usual
	earth: 'melee',
	ice: 'melee',
	fire: 'ranged',
	wind: 'ranged',
	water: 'aoe',
	electric: 'aoe',
};

const SPEED_TENDENCY = {
	wind: { attackSpeed: 'fast', movementSpeed: 'fast' },
	earth: { attackSpeed: 'very-fast', movementSpeed: 'slow' },
	fire: { attackSpeed: 'medium', movementSpeed: 'very-fast' },
	ice: { attackSpeed: 'fast', movementSpeed: 'medium' },
	electric: { attackSpeed: 'slow', movementSpeed: 'very-fast' },
	water: { attackSpeed: 'medium', movementSpeed: 'fast' },
};

const NAME_PARTS = {
	fire: [
		'Inferno',
		'Cinder',
		'Ash',
		'Flare',
		'Blaze',
		'Ember',
		'Pyre',
		'Magma',
	],
	water: [
		'Tide',
		'Brine',
		'Mist',
		'Reef',
		'Lagoon',
		'Riptide',
		'Swell',
		'Current',
	],
	electric: [
		'Volt',
		'Arc',
		'Static',
		'Neon',
		'Storm',
		'Spark',
		'Ion',
		'Charge',
	],
	earth: [
		'Stone',
		'Granite',
		'Basalt',
		'Quarry',
		'Clay',
		'Rubble',
		'Ironroot',
		'Terracotta',
	],
	wind: [
		'Gale',
		'Zephyr',
		'Breeze',
		'Draft',
		'Tempest',
		'Sirocco',
		'Updraft',
		'Cyclone',
	],
	ice: [
		'Frost',
		'Glacier',
		'Rime',
		'Hoarfang',
		'Crystal',
		'Permafrost',
		'Snow',
		'Aurora',
	],
};

const ROLE_PARTS = {
	melee: [
		'Brute',
		'Guard',
		'Maul',
		'Knight',
		'Brawler',
		'Crusher',
		'Bulwark',
		'Duelist',
	],
	ranged: [
		'Archer',
		'Sniper',
		'Gunner',
		'Darter',
		'Repeater',
		'Harrier',
		'Tracer',
		'Skirmisher',
	],
	aoe: [
		'Caller',
		'Weaver',
		'Conductor',
		'Vicar',
		'Pulse',
		'Grenadier',
		'Surgeon',
		'Lantern',
	],
};

function rangedInt(rng, min, max) {
	return Math.floor(rng() * (max - min + 1)) + min;
}

function chooseBehavior(rng, element) {
	const usual = BEHAVIOR_TENDENCY[element];
	return rng() < 0.8 ? usual : pick(rng, BEHAVIORS);
}

function chooseSpeeds(rng, element) {
	const usual = SPEED_TENDENCY[element];
	if (rng() < 0.8) return { ...usual };
	return {
		attackSpeed: pick(rng, ATTACK_SPEEDS),
		movementSpeed: pick(rng, MOVE_SPEEDS),
	};
}

function generateStats(rng, grade, element, behavior) {
	const ranges =
		grade === 2
			? { atk: [5, 15], def: [5, 15], hp: [60, 100] }
			: { atk: [10, 20], def: [10, 20], hp: [80, 120] };

	let attack = rangedInt(rng, ranges.atk[0], ranges.atk[1]);
	let defense = rangedInt(rng, ranges.def[0], ranges.def[1]);
	let maxHealth = rangedInt(rng, ranges.hp[0], ranges.hp[1]);

	// 80% of the time, bias stats by element group
	if (rng() < 0.8) {
		if (element === 'earth' || element === 'ice') {
			// tanky
			defense = clamp(defense + 3, ranges.def[0], ranges.def[1]);
			maxHealth = clamp(maxHealth + 12, ranges.hp[0], ranges.hp[1]);
			attack = clamp(attack - 1, ranges.atk[0], ranges.atk[1]);
		}
		if (element === 'fire' || element === 'wind') {
			// high attack + high hp
			attack = clamp(attack + 3, ranges.atk[0], ranges.atk[1]);
			maxHealth = clamp(maxHealth + 8, ranges.hp[0], ranges.hp[1]);
			defense = clamp(defense - 1, ranges.def[0], ranges.def[1]);
		}
		if (element === 'water' || element === 'electric') {
			// high attack + high defense
			attack = clamp(attack + 2, ranges.atk[0], ranges.atk[1]);
			defense = clamp(defense + 2, ranges.def[0], ranges.def[1]);
		}
	}

	// Small behavior nudge
	if (rng() < 0.8) {
		if (behavior === 'melee') {
			maxHealth = clamp(maxHealth + 4, ranges.hp[0], ranges.hp[1]);
			defense = clamp(defense + 1, ranges.def[0], ranges.def[1]);
		}
		if (behavior === 'ranged') {
			attack = clamp(attack + 1, ranges.atk[0], ranges.atk[1]);
		}
		if (behavior === 'aoe') {
			attack = clamp(attack + 1, ranges.atk[0], ranges.atk[1]);
			defense = clamp(defense + 1, ranges.def[0], ranges.def[1]);
		}
	}

	return { attack, defense, maxHealth };
}

function makeName(rng, element, behavior) {
	const a = pick(rng, NAME_PARTS[element]);
	const b = pick(rng, ROLE_PARTS[behavior]);
	return `${a} ${b}`;
}

function generateGradeFile({ grade, seed }) {
	const rng = makeRng(seed);
	const creatures = [];

	for (const element of ELEMENTS) {
		for (let i = 1; i <= 10; i += 1) {
			const behavior = chooseBehavior(rng, element);
			const speeds = chooseSpeeds(rng, element);
			const stats = generateStats(rng, grade, element, behavior);
			creatures.push({
				id: `g${grade}-${element}-${i}`,
				name: makeName(rng, element, behavior),
				behavior,
				element,
				...stats,
				attackSpeed: speeds.attackSpeed,
				movementSpeed: speeds.movementSpeed,
			});
		}
	}

	// Validate at least 10 of each element.
	const counts = Object.fromEntries(ELEMENTS.map((e) => [e, 0]));
	for (const c of creatures) counts[c.element] += 1;
	for (const e of ELEMENTS) {
		if (counts[e] < 10)
			throw new Error(`Expected >= 10 ${e}, got ${counts[e]}`);
	}

	return creatures;
}

function writeJson(fileName, data) {
	const outPath = path.join(OUT_DIR, fileName);
	fs.writeFileSync(outPath, JSON.stringify(data, null, '\t') + '\n', 'utf8');
	console.log(`Wrote ${outPath} (${data.length} creatures)`);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

writeJson(
	'grade2Creatures.json',
	generateGradeFile({ grade: 2, seed: 20260214 }),
);
writeJson(
	'grade3Creatures.json',
	generateGradeFile({ grade: 3, seed: 20260215 }),
);
