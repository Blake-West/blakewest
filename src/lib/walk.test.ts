import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endpoints, step } from './walk.ts';

test('endpoints are inside the grid, near opposite edges, and sometimes on them', () => {
	let onEdge = 0;
	for (let i = 0; i < 500; i++) {
		const [a, b] = endpoints(60, 40);
		for (const p of [a, b]) assert.ok(p.x >= 0 && p.x < 60 && p.y >= 0 && p.y < 40);
		assert.ok(Math.abs(a.x - b.x) >= 60 * 0.7 || Math.abs(a.y - b.y) >= 40 * 0.7);
		if ([a.x, b.x].includes(0) || [a.x, b.x].includes(59)) onEdge++;
		if ([a.y, b.y].includes(0) || [a.y, b.y].includes(39)) onEdge++;
	}
	assert.ok(onEdge > 50, `only ${onEdge} endpoints on an edge`);
});

test('walk moves one cardinal cell per step, stays inside, and reaches the target', () => {
	for (let run = 0; run < 50; run++) {
		const [a, b] = endpoints(60, 40);
		let p = a;
		let n = 0;
		while ((p.x !== b.x || p.y !== b.y) && n++ < 100_000) {
			const q = step(p, b, 60, 40);
			assert.equal(Math.abs(q.x - p.x) + Math.abs(q.y - p.y), 1);
			assert.ok(q.x >= 0 && q.x < 60 && q.y >= 0 && q.y < 40);
			p = q;
		}
		assert.ok(n < 100_000, 'walk did not arrive');
	}
});
