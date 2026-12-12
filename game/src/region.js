// Builds one region of the pass from the seed: a winding trail west to east, clearings off it,
// cliff drops along its edges, the region's own obstacle (chasm, ice wall, darkness), its items and
// monsters. Also carries the changes the mountain makes once the quest is done (the way back).
import { GEAR, GEAR_ORDER, H, MONSTERS, REGIONS, ROSTER, W } from './data.js';
import { regionRng } from './rng.js';

export const idx = (x, y) => y * W + x;
export const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function makeMonster(kind, x, y) {
  const m = MONSTERS[kind];
  return { kind, x, y, hp: m.hp, maxHp: m.hp, stun: 0, windup: null, aim: null, awake: false, hidden: false };
}

/** Tiles reachable from (x, y), counting ice walls and chasms as crossable (the gear opens them). */
function reachable(tiles, x, y) {
  const seen = new Uint8Array(W * H);
  const queue = [[x, y]];
  seen[idx(x, y)] = 1;
  while (queue.length > 0) {
    const [cx, cy] = queue.shift();
    for (const [dx, dy] of DIRS4) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!inside(nx, ny) || seen[idx(nx, ny)]) continue;
      const t = tiles[idx(nx, ny)];
      if (t === 'ROCK' || t === 'TREE' || t === 'DROP' || t === 'WATER' || t === 'RUBBLE') continue;
      seen[idx(nx, ny)] = 1;
      queue.push([nx, ny]);
    }
  }
  return seen;
}

/**
 * Build region `r` (0-based). `plan` is the run's plan: where each gear piece, the clue and the
 * rumour lie, and the quest with its true site.
 */
export function buildRegion(seed, r, plan) {
  const info = REGIONS[r];
  const rng = regionRng(seed, r);
  const tiles = new Array(W * H).fill('ROCK');
  const core = new Uint8Array(W * H);
  const ground = info.ground;
  const carve = (x, y) => {
    if (x > 0 && y > 0 && x < W - 1 && y < H - 1) tiles[idx(x, y)] = ground;
  };

  // The trail: three wide, drifting up and down as it climbs east.
  let y = rng.int(6, H - 7);
  const trail = [];
  for (let x = 1; x < W - 1; x += 1) {
    trail.push([x, y]);
    for (let d = -1; d <= 1; d += 1) carve(x, y + d);
    core[idx(x, y)] = 1;
    if (x % 2 === 0 && rng.chance(0.55)) {
      const ny = Math.max(4, Math.min(H - 5, y + (rng.chance(0.5) ? 1 : -1)));
      if (ny !== y) {
        carve(x, ny + (ny > y ? 1 : -1));
        y = ny;
      }
    }
  }
  const entry = { x: 0, y: trail[0][1] };
  const exit = { x: W - 1, y: trail[trail.length - 1][1] };

  // Clearings off the trail, spread along it.
  const clearings = [];
  const count = info.summit ? 5 : 4;
  for (let i = 0; i < count; i += 1) {
    const span = Math.floor((W - 16) / count);
    const tx = 8 + i * span + rng.int(0, span - 4);
    const ty = trail[Math.min(trail.length - 1, tx - 1)][1];
    const cy = Math.max(3, Math.min(H - 4, ty + (rng.chance(0.5) ? -1 : 1) * rng.int(2, 4)));
    const rx = rng.int(3, 5);
    const ry = rng.int(2, 3);
    for (let yy = cy - ry; yy <= cy + ry; yy += 1) {
      for (let xx = tx - rx; xx <= tx + rx; xx += 1) {
        if (((xx - tx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1) carve(xx, yy);
      }
    }
    for (let yy = Math.min(cy, ty); yy <= Math.max(cy, ty); yy += 1) carve(tx, yy);
    clearings.push({ x: tx, y: cy });
  }
  if (info.dark) {
    // The cave: a few pools of meltwater in the clearings.
    for (const c of clearings) if (rng.chance(0.6)) tiles[idx(c.x + rng.int(-1, 1), c.y)] = 'WATER';
  }

  // Pines by the rock, never on the trail's middle line.
  for (let i = 0; i < W * H; i += 1) {
    if (tiles[i] !== ground || core[i]) continue;
    const x = i % W;
    const yy = Math.floor(i / W);
    const byRock = DIRS4.some(([dx, dy]) => inside(x + dx, yy + dy) && tiles[idx(x + dx, yy + dy)] === 'ROCK');
    if (byRock && rng.chance(info.trees * 3)) tiles[i] = 'TREE';
  }

  // Cliff drops along the trail: rock beside walkable ground falls away. A shoved foe goes over.
  if (info.ledges) {
    for (let i = 0; i < W * H; i += 1) {
      if (tiles[i] !== 'ROCK') continue;
      const x = i % W;
      const yy = Math.floor(i / W);
      if (x < 3 || x > W - 4) continue;
      const byGround = DIRS4.some(([dx, dy]) => inside(x + dx, yy + dy) && tiles[idx(x + dx, yy + dy)] === ground);
      if (byGround && rng.chance(0.5)) tiles[i] = 'DROP';
    }
  }

  let bridge = null;
  if (info.chasm) {
    // A chasm splits the region top to bottom; one rope bridge crosses it on the trail.
    const x0 = 28;
    const by = trail[x0 - 1][1];
    for (let yy = 0; yy < H; yy += 1) for (let x = x0; x < x0 + 4; x += 1) tiles[idx(x, yy)] = yy === by ? 'BRIDGE' : 'CHASM';
    bridge = { x0, y: by };
  }
  if (info.ice) {
    // An ice wall across the whole trail: the ice axe cuts through it.
    for (let yy = 1; yy < H - 1; yy += 1) for (let x = 30; x < 32; x += 1) if (tiles[idx(x, yy)] === ground || tiles[idx(x, yy)] === 'TREE') tiles[idx(x, yy)] = 'ICE';
  }

  tiles[idx(entry.x, entry.y)] = 'DOWN';
  if (!info.summit) tiles[idx(exit.x, exit.y)] = 'UP';

  // Where things may go: reachable walkable ground, away from the entry.
  const reach = reachable(tiles, entry.x, entry.y);
  const free = [];
  for (let i = 0; i < W * H; i += 1) if (reach[i] && tiles[i] === ground) free.push({ x: i % W, y: Math.floor(i / W) });
  const taken = new Set();
  const place = (minX, maxX, prefer) => {
    const pool = rng.shuffle(free.filter((p) => p.x >= minX && p.x <= maxX && !taken.has(idx(p.x, p.y)) && (!prefer || !core[idx(p.x, p.y)])));
    const spot = pool[0] ?? rng.pick(free);
    taken.add(idx(spot.x, spot.y));
    return spot;
  };

  const items = [];
  // Gear lies before this region's own obstacle, so it can always be reached.
  const beforeWall = info.chasm || info.ice ? 26 : W - 3;
  for (const id of GEAR_ORDER) if (plan.gear[id] === r) items.push({ kind: 'gear', id, ...place(6, beforeWall, true) });
  for (let i = 0; i < (r >= 5 ? 2 : 1); i += 1) items.push({ kind: 'herb', ...place(8, W - 3, true) });
  if (plan.clue === r) items.push({ kind: 'clue', ...place(10, beforeWall, true) });
  if (plan.rumor === r) items.push({ kind: 'rumor', ...place(6, W - 3, true) });

  const sites = [];
  if (info.summit) {
    const spots = rng.shuffle(clearings.slice(1)).slice(0, 3);
    spots.forEach((s, i) => {
      tiles[idx(s.x, s.y)] = ground;
      taken.add(idx(s.x, s.y));
      sites.push({ x: s.x, y: s.y, i, opened: false, hits: 0 });
    });
  }

  // Monsters: the region's roster, placed away from the entry; wolves run in pairs.
  const monsters = [];
  const roster = ROSTER[r].slice();
  for (const kind of roster) {
    const spot = place(14, W - 3, false);
    monsters.push(makeMonster(kind, spot.x, spot.y));
    if (kind === 'wolf' && r > 0) {
      const mate = free.find((p) => Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y) === 2 && !taken.has(idx(p.x, p.y)));
      if (mate) {
        taken.add(idx(mate.x, mate.y));
        monsters.push(makeMonster('wolf', mate.x, mate.y));
      }
    }
  }
  if (info.summit && plan.quest === 'beast') {
    const den = sites[plan.trueSite];
    const spot = free.find((p) => Math.abs(p.x - den.x) + Math.abs(p.y - den.y) === 1) ?? den;
    const beast = makeMonster('beast', spot.x, spot.y);
    beast.hidden = true;
    monsters.push(beast);
  }

  return {
    r, tiles, items, monsters, sites, entry, exit, trail, clearings, bridge,
    seen: new Uint8Array(W * H), changes: [], changed: false,
  };
}

/** The way back: what the mountain has done to region `reg` once the quest is done. Returns lines for the log. */
export function changeForReturn(seed, reg, plan) {
  if (reg.changed) return [];
  reg.changed = true;
  const rng = regionRng(seed, reg.r, 1);
  const info = REGIONS[reg.r];
  const notes = [];
  const ground = info.ground;

  if (reg.bridge) {
    for (let x = reg.bridge.x0; x < reg.bridge.x0 + 4; x += 1) reg.tiles[idx(x, reg.bridge.y)] = 'CHASM';
    notes.push('The rope bridge has snapped: only a climbing rope crosses the chasm now.');
  }
  if (plan.avalanche === reg.r) {
    // Rubble buries the trail; a new, narrower way opens around it.
    const t = reg.trail[38];
    const xr = t[0];
    for (let yy = 1; yy < H - 1; yy += 1) {
      const i = idx(xr, yy);
      if (reg.tiles[i] === ground || reg.tiles[i] === 'TREE') reg.tiles[i] = 'RUBBLE';
    }
    const yd = t[1] > H / 2 ? Math.max(1, t[1] - 5) : Math.min(H - 2, t[1] + 5);
    const step = yd > t[1] ? 1 : -1;
    for (let yy = t[1]; yy !== yd + step; yy += step) {
      reg.tiles[idx(xr - 3, yy)] = ground;
      reg.tiles[idx(xr + 3, yy)] = ground;
    }
    for (let x = xr - 3; x <= xr + 3; x += 1) reg.tiles[idx(x, yd)] = ground;
    notes.push('An avalanche has buried the trail. A goat track loops around the rubble.');
  }
  if (reg.r <= 2) {
    for (let i = 0; i < W * H; i += 1) if (reg.tiles[i] === 'GRASS' && rng.chance(0.55)) reg.tiles[i] = 'SNOW';
    notes.push('Fresh snow has fallen over the lower pass.');
  }
  // The mountain sends its wights after whoever carries the quest down.
  const free = [];
  for (let i = 0; i < W * H; i += 1) if (reg.tiles[i] === ground || reg.tiles[i] === 'SNOW') free.push(i);
  const n = reg.r >= 4 ? 2 : 1;
  for (let k = 0; k < n; k += 1) {
    const spots = free.filter((i) => Math.abs((i % W) - 30) < 18);
    const i = rng.pick(spots.length > 0 ? spots : free);
    const w = makeMonster('wight', i % W, Math.floor(i / W));
    reg.monsters.push(w);
  }
  notes.push(n === 1 ? 'A frost wight walks the trail behind you.' : 'Frost wights walk the trail behind you.');
  reg.changes = notes;
  return notes;
}

/** Decide the whole run from its seed: quest, true site, where gear and clues lie, where the avalanche falls. */
export function planRun(seed) {
  const rng = regionRng(seed, 99);
  const quest = rng.pick(['relic', 'curse', 'beast']);
  const gear = {};
  for (const id of GEAR_ORDER) gear[id] = rng.pick(GEAR[id].regions);
  const clue = rng.int(2, 5);
  let rumor = rng.int(1, 3);
  if (rumor === clue) rumor = 1;
  const trueSite = rng.int(0, 2);
  const falseSite = (trueSite + rng.int(1, 2)) % 3;
  return { quest, gear, clue, rumor, trueSite, falseSite, avalanche: rng.int(5, 7) };
}
