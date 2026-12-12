// Field of view: which tiles the adventurer can see this turn, by straight lines of sight.
import { H, T, W } from './data.js';
import { idx, inside } from './region.js';

/** True when nothing opaque stands strictly between (x0, y0) and (x1, y1). */
export function lineOfSight(tiles, x0, y0, x1, y1) {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  while (!(x === x1 && y === y1)) {
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
    if (x === x1 && y === y1) return true;
    if (T[tiles[idx(x, y)]].opaque) return false;
  }
  return true;
}

/** The visible tiles from (px, py) within `radius`, as a byte mask; also marks them seen in `seen`. */
export function computeVisible(tiles, seen, px, py, radius) {
  const vis = new Uint8Array(W * H);
  for (let y = py - radius; y <= py + radius; y += 1) {
    for (let x = px - radius; x <= px + radius; x += 1) {
      if (!inside(x, y)) continue;
      if ((x - px) ** 2 + (y - py) ** 2 > radius * radius + radius) continue;
      if (lineOfSight(tiles, px, py, x, y)) {
        vis[idx(x, y)] = 1;
        seen[idx(x, y)] = 1;
      }
    }
  }
  return vis;
}
