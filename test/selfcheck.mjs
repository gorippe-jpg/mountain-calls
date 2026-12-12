// Self-check (node test/selfcheck.mjs): every seed's pass can be climbed and descended with the
// gear it hands out, random play never throws, and every screenshot scene stages without error.
import assert from 'node:assert/strict';
import { H, W } from '../game/src/data.js';
import { Game } from '../game/src/game.js';
import { changeForReturn, idx } from '../game/src/region.js';
import { stageShot } from '../game/src/shots.js';

/** Can (from) reach (to) in region `reg` with all gear (ice and chasm crossable, monsters ignored)? */
function connected(reg, from, to) {
  const seen = new Uint8Array(W * H);
  const q = [from];
  seen[idx(from.x, from.y)] = 1;
  while (q.length) {
    const c = q.shift();
    if (c.x === to.x && c.y === to.y) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = c.x + dx;
      const y = c.y + dy;
      if (x < 0 || y < 0 || x >= W || y >= H || seen[idx(x, y)]) continue;
      const t = reg.tiles[idx(x, y)];
      if (['ROCK', 'TREE', 'DROP', 'WATER', 'RUBBLE'].includes(t)) continue;
      seen[idx(x, y)] = 1;
      q.push({ x, y });
    }
  }
  return false;
}

for (let seed = 1; seed <= 300; seed += 1) {
  const g = new Game(seed);
  for (let r = 0; r < 9; r += 1) {
    const reg = g.region(r);
    const goal = r === 8 ? reg.sites[g.plan.trueSite] : reg.exit;
    assert.ok(connected(reg, reg.entry, goal.x !== undefined && r === 8 ? { x: goal.x - 1, y: goal.y } : goal) || connected(reg, reg.entry, { x: goal.x + 1, y: goal.y }) || connected(reg, reg.entry, { x: goal.x, y: goal.y - 1 }) || connected(reg, reg.entry, { x: goal.x, y: goal.y + 1 }), `seed ${seed} region ${r + 1}: goal unreachable`);
    for (const it of reg.items) assert.ok(connected(reg, reg.entry, it), `seed ${seed} region ${r + 1}: ${it.kind} unreachable`);
  }
  // The way back: after the mountain changes, every region below the summit still links exit to entry.
  for (let r = 0; r < 8; r += 1) {
    const reg = g.region(r);
    changeForReturn(seed, reg, g.plan);
    assert.ok(connected(reg, { x: reg.exit.x - 1, y: reg.exit.y }, reg.entry), `seed ${seed} region ${r + 1}: no way down`);
    reg.changed = false;
  }
}
for (let seed = 1; seed <= 300; seed += 1) {
  const g = new Game(seed);
  // Random play: never throws, always ends or keeps going.
  let k = 0;
  while (!g.over && k < 400) {
    const roll = (seed * 31 + k * 17) % 10;
    const dx = ((seed + k) % 3) - 1;
    const dy = ((seed * 7 + k * 3) % 3) - 1;
    if (roll < 7) g.move(dx || 1, dy);
    else if (roll < 9) g.shove(dx, dy);
    else g.eatHerb();
    k += 1;
  }
}

for (const seed of [1, 2, 3, 7, 11, 42]) {
  for (const name of ['fight', 'summit', 'return', 'end']) {
    const g = stageShot(name, seed);
    assert.ok(g.reg, `${name} ${seed}`);
  }
}
console.log('selfcheck ok');

// A finished quest carried to the trailhead wins; the trailhead refuses before the quest is done.
{
  const g = stageShot('return', 7);
  assert.ok(g.questDone);
  for (let r = 2; r >= 0; r -= 1) g.enter(r, 'down');
  const fresh = new Game(7);
  fresh.player.x = fresh.reg.entry.x + 1;
  fresh.player.y = fresh.reg.entry.y;
  fresh.move(-1, 0);
  assert.equal(fresh.over, null);
  g.player.x = g.reg.entry.x + 1;
  g.player.y = g.reg.entry.y;
  g.reg.monsters = [];
  g.move(-1, 0);
  assert.equal(g.over?.win, true);
  console.log('win path ok');
}
