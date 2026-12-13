/** A point on the walk grid, in whole cells. */
export type Point = { x: number; y: number };

const DIRS: Point[] = [
	{ x: 1, y: 0 },
	{ x: -1, y: 0 },
	{ x: 0, y: 1 },
	{ x: 0, y: -1 }
];

/**
 * Start near a random side and end near the opposite one: within the outer 15% of the grid,
 * weighted toward the edge itself.
 */
export function endpoints(cols: number, rows: number, rand = Math.random): [Point, Point] {
	const int = (lo: number, hi: number) => Math.floor(lo + rand() * (hi - lo));
	const near = (len: number) => Math.floor(rand() ** 2 * len * 0.15);
	const far = (len: number) => len - 1 - near(len);
	const side = Math.floor(rand() * 4); // 0 left, 1 right, 2 top, 3 bottom
	if (side < 2) {
		const [a, b] = [
			{ x: near(cols), y: int(0, rows) },
			{ x: far(cols), y: int(0, rows) }
		];
		return side === 0 ? [a, b] : [b, a];
	}
	const [a, b] = [
		{ x: int(0, cols), y: near(rows) },
		{ x: int(0, cols), y: far(rows) }
	];
	return side === 2 ? [a, b] : [b, a];
}

/**
 * One step up, down, left or right, never leaving the cols x rows grid; the directions toward
 * `to` are more likely.
 */
export function step(
	p: Point,
	to: Point,
	cols: number,
	rows: number,
	bias = 1.5,
	rand = Math.random
): Point {
	const dx = to.x - p.x;
	const dy = to.y - p.y;
	const d = Math.abs(dx) + Math.abs(dy) || 1;
	const inside = (dir: Point) =>
		p.x + dir.x >= 0 && p.x + dir.x < cols && p.y + dir.y >= 0 && p.y + dir.y < rows;
	const weights = DIRS.map((dir) =>
		inside(dir) ? 1 + bias * Math.max(0, (dir.x * dx + dir.y * dy) / d) : 0
	);
	let r = rand() * weights.reduce((a, b) => a + b);
	let i = weights.findIndex((wt) => (r -= wt) < 0);
	if (i === -1) i = weights.findLastIndex((wt) => wt > 0); // float rounding at the very top
	return { x: p.x + DIRS[i].x, y: p.y + DIRS[i].y };
}
