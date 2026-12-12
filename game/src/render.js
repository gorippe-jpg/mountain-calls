// Draws a run as text: the region map (with telegraphed attacks marked), the side panel (seed,
// region, quest, clue, gear, tactics, pass changes), the message log and the end-of-run report.
import { CREDITS, GEAR, GEAR_ORDER, H, MONSTERS, REGIONS, T, W } from './data.js';
import { idx } from './region.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cell = (ch, fg, bg) => `<span style="color:${fg}${bg ? `;background:${bg}` : ''}">${esc(ch)}</span>`;

/** Dim a #rrggbb colour for remembered but unseen tiles. */
function dim(hex) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(v * 0.38 + 12);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function itemGlyph(it) {
  if (it.kind === 'gear') return [GEAR[it.id].ch, GEAR[it.id].fg];
  if (it.kind === 'herb') return ['+', '#5fd35f'];
  if (it.kind === 'clue') return ['?', '#40e0ff'];
  return ['?', '#a08a70'];
}

/** Rock is drawn only where it borders open ground, so the map reads as a pass, not a wall of #. */
function edge(reg, x, y) {
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const t = reg.tiles[idx(Math.min(W - 1, Math.max(0, x + dx)), Math.min(H - 1, Math.max(0, y + dy)))];
      if (t !== 'ROCK') return true;
    }
  }
  return false;
}

export function drawMap(g) {
  const reg = g.reg;
  const over = new Map();
  for (const it of reg.items) over.set(idx(it.x, it.y), itemGlyph(it));
  for (const s of reg.sites) over.set(idx(s.x, s.y), ['Π', s.opened ? '#777' : '#ff7ad9']);
  const warn = new Map();
  for (const m of reg.monsters) {
    if (m.hp <= 0 || m.hidden || !g.visible[idx(m.x, m.y)]) continue;
    if (m.windup) for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) if (dx || dy) warn.set(idx(m.x + dx, m.y + dy), ['!', '#ffffff', '#a01828']);
    if (m.aim) for (const t of m.aim.line) warn.set(idx(t.x, t.y), ['*', '#1a1000', '#ff9a2e']);
  }
  for (const m of reg.monsters) {
    if (m.hp <= 0 || m.hidden) continue;
    const def = MONSTERS[m.kind];
    over.set(idx(m.x, m.y), [def.ch, def.fg, m.stun > 0 ? '#2e3d66' : null, true]);
  }
  over.set(idx(g.player.x, g.player.y), ['@', '#fff36b', '#3a3410', true]);

  const rows = [];
  for (let y = 0; y < H; y += 1) {
    let row = '';
    for (let x = 0; x < W; x += 1) {
      const i = idx(x, y);
      const tile = T[reg.tiles[i]];
      const vis = g.visible[i];
      if (!vis && !reg.seen[i]) { row += ' '; continue; }
      if (reg.tiles[i] === 'ROCK' && !edge(reg, x, y)) { row += ' '; continue; }
      const o = over.get(i);
      const w = vis ? warn.get(i) : null;
      if (vis && o && o[3]) row += w ? cell(o[0], '#000', w[2]) : cell(o[0], o[1], o[2]);
      else if (w) row += cell(w[0], w[1], w[2]);
      else if (o && !o[3]) row += cell(o[0], vis ? o[1] : dim(o[1]));
      else row += cell(tile.ch, vis ? tile.fg : dim(tile.fg));
    }
    rows.push(row);
  }
  return rows.join('\n');
}

function passStrip(g) {
  let out = '';
  for (let r = 0; r < 9; r += 1) {
    const cls = r === g.r ? 'here' : g.regions[r]?.changed ? 'changed' : r <= g.highest ? 'been' : 'todo';
    out += `<span class="pass ${cls}" title="${esc(REGIONS[r].name)}">${r + 1}</span>`;
  }
  return out;
}

export function drawPanel(g) {
  const p = g.player;
  const q = g.quest;
  const hpPct = Math.max(0, Math.round((100 * p.hp) / p.maxHp));
  const info = REGIONS[g.r];
  const flags = [info.dark ? 'dark' : '', info.cold ? 'cold' : '', info.ledges ? 'cliff drops' : ''].filter(Boolean).join(' · ');
  const clue = g.clueKnown
    ? `<b class="true">TRUE:</b> ${esc(g.clueText())}`
    : '<i>not found yet: a rune-stone <b class="clue">?</b> lies in regions 3-6</i>';
  const rumor = g.rumorKnown ? `<div class="sub">Scrawl (unreliable): ${esc(g.quest.names[g.plan.falseSite])}</div>` : '';
  const gear = GEAR_ORDER.map((id) => {
    const has = p.gear.has(id);
    return `<div class="gear ${has ? 'has' : 'miss'}"><span style="color:${GEAR[id].fg}">${esc(GEAR[id].ch)}</span> ${GEAR[id].name}<span class="does">${has ? esc(GEAR[id].does) : 'not found'}</span></div>`;
  }).join('');
  const tactics = g.tactics();
  const tacticHtml = tactics.length
    ? tactics.map((t) => `<div class="tac ${t.tone}">${esc(t.text)}</div>`).join('')
    : '<div class="tac info">No foe adjacent. Bump to attack, Shift+dir to shove.</div>';
  const changes = g.changes.length
    ? `<h3>The pass has changed</h3>${g.changes.slice(-4).map((c) => `<div class="change">${esc(c)}</div>`).join('')}`
    : '';
  return `
    <h1>WHEN THE MOUNTAIN CALLS</h1>
    <div class="row"><span>Seed <b>${g.seed}</b></span><span>Turn <b>${g.turn}</b></span><span>Kills <b>${g.kills}</b></span></div>
    <div class="row"><span>Region <b>${g.r + 1}/9</b> ${esc(info.name)}</span></div>
    <div class="strip">${passStrip(g)}<span class="sub">${esc(flags)}</span></div>
    <div class="hp"><span>HP ${Math.max(0, p.hp)}/${p.maxHp}</span><div class="bar"><div style="width:${hpPct}%"></div></div><span>Herbs ${p.herbs}</span></div>
    <h3>Quest</h3>
    <div class="quest">${esc(q.title)}</div>
    <div class="sub">${g.questDone ? '<b class="true">DONE</b> - now get down to region 1 alive' : `Three ${q.site}s on the summit; only one is true.`}</div>
    <h3>Clue</h3><div>${clue}</div>${rumor}
    <h3>Gear</h3>${gear}
    <h3>Tactics now</h3>${tacticHtml}
    ${changes}`;
}

export function drawLog(g) {
  return g.messages.slice(-5).map((m) => `<div>${esc(m.text)}</div>`).join('');
}

export function drawEnd(g) {
  if (!g.over) return '';
  const o = g.over;
  return `
    <div class="endbox ${o.win ? 'win' : 'lose'}">
      <h2>${o.win ? 'YOU CAME HOME' : 'THE MOUNTAIN KEEPS YOU'}</h2>
      <pre class="art">${o.win ? '       ^          @\n   ^  ^^^  ^    /|\n  ^^^^^^^^^^^^  / \u2502' : '       ^\n   ^  ^^^  ^\n  ^^^^^+^^^^^\n       RIP'}</pre>
      <table>
        <tr><td>Outcome</td><td><b>${o.win ? 'Victory: quest done and home alive' : `Death in region ${o.region}`}</b></td></tr>
        <tr><td>Cause</td><td>${esc(o.win ? 'walked out of the trailhead' : o.cause)}</td></tr>
        <tr><td>Quest</td><td>${esc(g.quest.title)}: ${g.questDone ? 'done' : 'failed'}</td></tr>
        <tr><td>Seed</td><td>${g.seed}</td></tr>
        <tr><td>Highest region</td><td>${g.highest + 1} of 9</td></tr>
        <tr><td>Turns / kills</td><td>${o.turn} / ${g.kills}</td></tr>
        <tr><td>Gear carried</td><td>${[...g.player.gear].map((id) => GEAR[id].name).join(', ') || 'none'}</td></tr>
      </table>
      <div class="sub">Enter: new seed · R: retry seed ${g.seed}</div>
      <div class="credits">${esc(CREDITS)}</div>
    </div>`;
}

export function render(g, el) {
  el.map.innerHTML = drawMap(g);
  el.panel.innerHTML = drawPanel(g);
  el.log.innerHTML = drawLog(g);
  el.end.innerHTML = drawEnd(g);
  el.end.hidden = !g.over;
  el.status.textContent = g.messages.at(-1)?.text ?? '';
}
