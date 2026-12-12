// Keyboard: arrows, numpad and hjklyubn move (and bump-attack); Shift with a direction shoves.
const DIRS = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  h: [-1, 0], l: [1, 0], k: [0, -1], j: [0, 1], y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  Numpad4: [-1, 0], Numpad6: [1, 0], Numpad8: [0, -1], Numpad2: [0, 1],
  Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
};

/** Calls `act(name, dx, dy)` for each command key; returns the listener so it can be removed. */
export function bindKeys(act) {
  const onKey = (e) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const dir = DIRS[e.code] ?? DIRS[key];
    if (dir) {
      e.preventDefault();
      act(e.shiftKey ? 'shove' : 'move', dir[0], dir[1]);
    } else if (key === '.' || key === ' ' || e.code === 'Numpad5') {
      e.preventDefault();
      act('wait');
    } else if (key === 'e') act('herb');
    else if (key === 'Enter') act('newrun');
    else if (key === 'r') act('retry');
  };
  window.addEventListener('keydown', onKey);
  return onKey;
}
