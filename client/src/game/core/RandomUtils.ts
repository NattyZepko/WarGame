export class RandomUtils {
	pickOne<T>(items: readonly T[]): T {
		if (items.length === 0) throw new Error('Cannot pick from empty list');
		const i = Math.floor(Math.random() * items.length);
		return items[i]!;
	}
}
