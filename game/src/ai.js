// How each monster takes its turn. Every dangerous attack is shown a turn ahead (a slam's ! tiles,
// a sling's * line), so each ordinary fight is a choice: step out, shove, or trade blows.
import { MONSTERS } from './data.js';
import { lineOfSight } from './fov.js';

const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** The tiles a sling stone flies over from `m` along (dx, dy), up to 7, stopping at anything solid. */
export function slingLine(g, m, dx, dy) {
  const line = [];
  for (let k = 1; k <= 7; k += 1) {
    const x = m.x + dx * k;
    const y = m.y + dy * k;
    if (!g.passable(x, y, true)) break;
    line.push({ x, y });
  }
  return line;
}

/** One step toward (or, with `away`, from) the player, onto a free tile; false when boxed in. */
function step(g, m, away = false) {
  const p = g.player;
  let best = null;
  let bestScore = Infinity;
  for (const [dx, dy] of DIRS8) {
    const x = m.x + dx;
    const y = m.y + dy;
    if (!g.passable(x, y, false) || g.monsterAt(x, y) || (x === p.x && y === p.y)) continue;
    let score = Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) + 0.1 * (Math.abs(x - p.x) + Math.abs(y - p.y));
    if (away) score = -score;
    if (score < bestScore) { bestScore = score; best = [x, y]; }
  }
  if (!best) return false;
  [m.x, m.y] = best;
  return true;
}

function pack(g, m, def) {
  if (cheb(m, g.player) === 1) {
    g.hurtPlayer(def.dmg, `The ${def.name} bites you`);
    return;
  }
  step(g, m);
}

function sling(g, m, def) {
  const p = g.player;
  if (m.aim) {
    const hit = m.aim.line.some((t) => t.x === p.x && t.y === p.y);
    if (hit && g.player.gear.has('shield')) g.log(`A sling stone cracks off your hide shield.`);
    else if (hit) g.hurtPlayer(def.dmg, `A sling stone from the ${def.name} hits you`);
    else g.log(`A sling stone whistles past where you stood.`);
    m.aim = null;
    return;
  }
  const dx = Math.sign(p.x - m.x);
  const dy = Math.sign(p.y - m.y);
  const aligned = p.x === m.x || p.y === m.y || Math.abs(p.x - m.x) === Math.abs(p.y - m.y);
  const d = cheb(m, p);
  if (aligned && d >= 2 && d <= 7 && lineOfSight(g.reg.tiles, m.x, m.y, p.x, p.y)) {
    m.aim = { dx, dy, line: slingLine(g, m, dx, dy) };
    g.log(`The ${def.name} whirls its sling: a stone flies down the * line next turn.`);
    return;
  }
  if (d <= 2) { if (!step(g, m, true)) pack(g, m, { ...def, dmg: 1, name: def.name }); return; }
  step(g, m);
}

function slam(g, m, def) {
  if (m.windup) {
    const p = g.player;
    if (cheb(m, p) === 1) g.hurtPlayer(def.dmg, `The ${def.name}'s slam crushes you`);
    else g.log(`The ${def.name}'s slam shakes the ground where you stood.`);
    m.windup = null;
    return;
  }
  if (cheb(m, g.player) === 1) {
    m.windup = true;
    g.log(`The ${def.name} rears up: its slam hits every ! tile next turn.`);
    return;
  }
  // Heavy and slow: it moves only on even turns.
  if (g.turn % 2 === 0) step(g, m);
}

const ACTS = { pack, sling, slam };

/** Every awake monster in the current region acts once. */
export function monstersAct(g) {
  const p = g.player;
  for (const m of g.reg.monsters) {
    if (m.hp <= 0 || g.over) continue;
    const def = MONSTERS[m.kind];
    if (m.hidden) {
      if (cheb(m, p) <= 3) {
        m.hidden = false;
        m.awake = true;
        g.log(`The snow heaves: ${def.name} rises from its den!`);
      }
      continue;
    }
    if (!m.awake) {
      const range = g.sightRadius();
      if (cheb(m, p) <= range && lineOfSight(g.reg.tiles, m.x, m.y, p.x, p.y)) m.awake = true;
      else continue;
    }
    if (m.stun > 0) {
      m.stun -= 1;
      m.windup = null;
      m.aim = null;
      continue;
    }
    ACTS[def.act](g, m, def);
  }
}
