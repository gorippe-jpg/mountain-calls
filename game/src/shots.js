// The screenshot scenes behind ?shot=fight|summit|return|end. Each builds a real run from the seed
// and walks it forward with the game's own rules (gear picked up where it lies, regions entered in
// order, the quest done at its true site), then sets up the moment the screenshot shows and lets
// the monsters take one real turn.
import { Game } from './game.js';
import { lineOfSight } from './fov.js';

const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Climb from the current region to region `to` (0-based), taking every item on the way. */
function climb(g, to) {
  while (true) {
    const reg = g.reg;
    for (const it of reg.items.slice()) {
      if (it.kind === 'rumor' || it.kind === 'herb') continue;
      g.player.x = it.x;
      g.player.y = it.y;
      g.pickUp();
    }
    if (g.r === to) break;
    g.turn += 30;
    g.enter(g.r + 1, 'up');
  }
}

const free = (g, x, y) => g.passable(x, y, false) && !g.monsterAt(x, y) && !g.siteAt(x, y);

/** A wolf on the lip of a drop with the player behind it, a second wolf beside, a slinger in line. */
function stageFight(g) {
  for (const r of [2, 1, 3]) {
    climb(g, r);
    const reg = g.reg;
    const wolves = reg.monsters.filter((m) => m.kind === 'wolf');
    const slinger = reg.monsters.find((m) => m.kind === 'slinger');
    if (wolves.length < 2 || !slinger) continue;
    for (let i = 0; i < reg.tiles.length; i += 1) {
      if (reg.tiles[i] !== 'DROP') continue;
      const dx0 = i % 60;
      const dy0 = Math.floor(i / 60);
      for (const [dx, dy] of D4) {
        const f1 = [dx0 - dx, dy0 - dy];
        const f2 = [dx0 - 2 * dx, dy0 - 2 * dy];
        if (f1[0] < 12 || !free(g, ...f1) || !free(g, ...f2)) continue;
        const side = [[f2[0] + dy, f2[1] + dx], [f2[0] - dy, f2[1] - dx]].find((t) => free(g, ...t));
        if (!side) continue;
        const lanes = [];
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
          for (const k of [4, 5]) {
            const t = [f2[0] - sx * k, f2[1] - sy * k];
            if (free(g, ...t) && !(t[0] === side[0] && t[1] === side[1]) && !(t[0] === f1[0] && t[1] === f1[1])) lanes.push(t);
          }
        }
        const lane = lanes.find((t) => lineOfSight(reg.tiles, t[0], t[1], f2[0], f2[1]));
        if (!lane) continue;
        g.player.x = f2[0];
        g.player.y = f2[1];
        [wolves[0].x, wolves[0].y] = f1;
        [wolves[1].x, wolves[1].y] = side;
        [slinger.x, slinger.y] = lane;
        for (const m of reg.monsters) m.awake = m === wolves[0] || m === wolves[1] || m === slinger;
        g.player.hp = 17;
        g.log('Wolves on the ledge path, and a slinger above.');
        g.wait();
        return g;
      }
    }
  }
  return g;
}

/** At the summit with the true clue in hand, the three sites in view. */
function stageSummit(g) {
  climb(g, 8);
  const reg = g.reg;
  const site = reg.sites[g.plan.trueSite];
  const spot = [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, 2], [2, -2], [-2, -2], [2, 0], [-2, 0]]
    .map(([dx, dy]) => [site.x + dx, site.y + dy]).find((t) => free(g, ...t));
  if (spot) [g.player.x, g.player.y] = spot;
  for (const m of reg.monsters) m.awake = false;
  g.player.hp = 15;
  g.rumorKnown = true;
  g.wait();
  return g;
}

/** Quest done; back down at the Chasm Bridge, which has fallen, with the rope in the pack. */
function stageReturn(g) {
  climb(g, 8);
  const site = g.reg.sites[g.plan.trueSite];
  for (let k = 0; k < 6 && !g.questDone; k += 1) {
    if (g.plan.quest === 'beast') {
      const beast = g.reg.monsters.find((m) => m.kind === 'beast');
      beast.hidden = false;
      g.attack(beast);
    } else g.useSite(site);
  }
  for (let r = 7; r >= 3; r -= 1) {
    g.turn += 25;
    g.enter(r, 'down');
  }
  const reg = g.reg;
  const bx = reg.bridge.x0 + 5;
  const spot = [0, 1, -1, 2, -2].map((d) => [bx, reg.bridge.y + d]).find((t) => free(g, ...t));
  if (spot) [g.player.x, g.player.y] = spot;
  g.player.hp = 13;
  g.wait();
  return g;
}

/** A death: worn down in the cold, beside a rockback whose slam lands. */
function stageEnd(g) {
  climb(g, 6);
  const reg = g.reg;
  let rock = reg.monsters.find((m) => m.kind === 'rockback');
  const p = g.player;
  if (!rock) return g;
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [rock.x + dx, rock.y + dy]).find((t) => free(g, ...t));
  if (spot) [p.x, p.y] = spot;
  rock.awake = true;
  p.hp = 4;
  g.wait();
  g.wait();
  return g;
}

const SCENES = { fight: stageFight, summit: stageSummit, return: stageReturn, end: stageEnd };

export function stageShot(name, seed) {
  const g = new Game(seed);
  (SCENES[name] ?? stageFight)(g);
  g.reg.seen.fill(1);
  g.updateView();
  return g;
}
