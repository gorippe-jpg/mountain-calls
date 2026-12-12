// Every fixed table of the game: tiles, the nine regions of the pass, gear, monsters, quests, credits.

export const W = 60;
export const H = 23;

/** Tiles: glyph, colour, whether it can be walked and whether it blocks sight. */
export const T = {
  ROCK: { ch: '#', fg: '#6b6f7a', walk: false, opaque: true, name: 'rock' },
  FLOOR: { ch: '.', fg: '#8a8f80', walk: true, opaque: false, name: 'trail' },
  GRASS: { ch: '"', fg: '#6f9a4e', walk: true, opaque: false, name: 'grass' },
  SNOW: { ch: '.', fg: '#dfe8f0', walk: true, opaque: false, name: 'snow' },
  TREE: { ch: '♣', fg: '#3f8a4a', walk: false, opaque: true, name: 'pine' },
  DROP: { ch: ':', fg: '#4a6fa8', walk: false, opaque: false, name: 'cliff drop' },
  CHASM: { ch: ':', fg: '#2f4f8f', walk: false, opaque: false, name: 'chasm' },
  BRIDGE: { ch: '=', fg: '#c49a5a', walk: true, opaque: false, name: 'rope bridge' },
  ICE: { ch: '%', fg: '#8fd8ff', walk: false, opaque: true, name: 'ice wall' },
  RUBBLE: { ch: '^', fg: '#b0a08a', walk: false, opaque: true, name: 'avalanche rubble' },
  WATER: { ch: '~', fg: '#3c7fc4', walk: false, opaque: false, name: 'meltwater' },
  DOWN: { ch: '<', fg: '#ffd166', walk: true, opaque: false, name: 'path down' },
  UP: { ch: '>', fg: '#ffd166', walk: true, opaque: false, name: 'path up' },
};

/** The pass, bottom to top. `dark` needs the lantern, `cold` the fur cloak; `ledges` lines the trail with drops. */
export const REGIONS = [
  { name: 'Trailhead Meadow', ground: 'GRASS', ledges: false, trees: 0.08 },
  { name: 'Pine Gully', ground: 'GRASS', ledges: true, trees: 0.12 },
  { name: 'Shrine Ledges', ground: 'FLOOR', ledges: true, trees: 0.03 },
  { name: 'Chasm Bridge', ground: 'FLOOR', ledges: true, chasm: true, trees: 0.02 },
  { name: 'Hollow Cave', ground: 'FLOOR', ledges: false, dark: true, trees: 0 },
  { name: 'Frost Shelf', ground: 'SNOW', ledges: true, cold: true, trees: 0.02 },
  { name: 'Icefall', ground: 'SNOW', ledges: false, cold: true, ice: true, trees: 0 },
  { name: 'Windward Ridge', ground: 'SNOW', ledges: true, cold: true, trees: 0 },
  { name: 'The Summit', ground: 'SNOW', ledges: true, cold: true, summit: true, trees: 0 },
];

/** Gear: where it may lie (region indexes, 0-based) and what it changes. */
export const GEAR = {
  lantern: { name: 'Lantern', ch: '(', fg: '#ffcc55', regions: [1, 2, 3], does: 'sight 8 in Hollow Cave (else 2)' },
  cloak: { name: 'Fur Cloak', ch: '[', fg: '#d9a066', regions: [2, 3, 4], does: 'no cold damage in regions 6-9' },
  axe: { name: 'Ice Axe', ch: '/', fg: '#9fe0ff', regions: [3, 4, 5], does: 'breaks ice walls, +1 damage' },
  rope: { name: 'Climbing Rope', ch: '&', fg: '#e0c080', regions: [5, 6], does: 'cross a chasm where a bridge fell' },
  shield: { name: 'Hide Shield', ch: ']', fg: '#c08a5a', regions: [1, 2, 3, 4], does: 'blocks sling stones' },
};
export const GEAR_ORDER = ['lantern', 'cloak', 'axe', 'rope', 'shield'];

/** Monsters. `act` names the behaviour in ai.js. */
export const MONSTERS = {
  wolf: { name: 'grey wolf', ch: 'w', fg: '#c8c8c8', hp: 4, dmg: 2, act: 'pack' },
  slinger: { name: 'goblin slinger', ch: 'g', fg: '#9acd32', hp: 3, dmg: 3, act: 'sling' },
  rockback: { name: 'rockback', ch: 'R', fg: '#c98b4a', hp: 9, dmg: 5, act: 'slam', heavy: true },
  wight: { name: 'frost wight', ch: 'W', fg: '#a0e8ff', hp: 6, dmg: 3, act: 'pack' },
  beast: { name: 'the Gloam Stag', ch: 'Ω', fg: '#ff5577', hp: 22, dmg: 5, act: 'slam', heavy: true },
};

/** Which monsters each region may hold on the way up. */
export const ROSTER = [
  ['wolf'], ['wolf', 'wolf', 'slinger'], ['wolf', 'slinger'], ['slinger', 'wolf', 'rockback'],
  ['rockback', 'wolf'], ['wolf', 'slinger', 'rockback'], ['wolf', 'rockback'], ['slinger', 'slinger', 'wolf', 'rockback'], ['wolf', 'rockback'],
];

/** The three quests a seed chooses between; each puts three marked sites on the summit, one of them true. */
export const QUESTS = {
  relic: {
    title: 'Recover the Sunstone relic',
    site: 'cairn', verb: 'dig under',
    names: ['Crow Cairn', 'Moon Cairn', 'Wolf Cairn'],
    done: 'You lift the Sunstone from the cairn. Now get it down the mountain.',
  },
  curse: {
    title: 'Break the curse of the frozen bells',
    site: 'totem', verb: 'smash',
    names: ['Bell Totem', 'Horn Totem', 'Antler Totem'],
    done: 'The totem splits and the bells fall silent. The curse is broken. Get down alive.',
  },
  beast: {
    title: 'Drive out the Gloam Stag',
    site: 'den', verb: 'search',
    names: ['North Den', 'Split-Rock Den', 'Ice Den'],
    done: 'The Gloam Stag bolts over the ridge and is gone. Get down alive.',
  },
};

export const CREDITS = 'Credits: game, ASCII map and code are original work for this entry. No itch.io art pack is used: every glyph is drawn as text by the game in the browser\'s monospace font.';
