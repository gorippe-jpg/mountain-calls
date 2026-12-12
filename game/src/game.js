// The rules of a run: the adventurer, turns, moving between regions, fighting and shoving, gear,
// the quest at the summit, the changed pass on the way down, and how the run ends.
import { monstersAct } from './ai.js';
import { GEAR, MONSTERS, QUESTS, REGIONS, T } from './data.js';
import { computeVisible } from './fov.js';
import { buildRegion, changeForReturn, idx, inside, makeMonster, planRun } from './region.js';

const PLAYER_HP = 24;

export class Game {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.plan = planRun(this.seed);
    this.quest = QUESTS[this.plan.quest];
    this.regions = [];
    this.turn = 0;
    this.messages = [];
    this.questDone = false;
    this.clueKnown = false;
    this.rumorKnown = false;
    this.changes = [];
    this.kills = 0;
    this.highest = 0;
    this.over = null;
    this.player = { x: 0, y: 0, hp: PLAYER_HP, maxHp: PLAYER_HP, gear: new Set(), herbs: 0 };
    this.enter(0, 'up');
    this.log(`Seed ${this.seed}. The mountain calls: ${this.quest.title}.`);
    this.log('Climb east (>) through nine regions, then come back down to the trailhead (<).');
  }

  region(r) {
    if (!this.regions[r]) this.regions[r] = buildRegion(this.seed, r, this.plan);
    return this.regions[r];
  }

  get reg() { return this.regions[this.r]; }
  get info() { return REGIONS[this.r]; }

  log(text) {
    this.messages.push({ text, turn: this.turn });
    if (this.messages.length > 60) this.messages.shift();
  }

  /** Move into region `r`, arriving at its west edge when climbing and its east edge when descending. */
  enter(r, going) {
    this.r = r;
    const reg = this.region(r);
    const at = going === 'up' ? reg.entry : reg.exit;
    this.player.x = at.x + (going === 'up' ? 1 : -1);
    this.player.y = at.y;
    this.highest = Math.max(this.highest, r);
    if (r > 0 || going === 'down') this.log(`Region ${r + 1}: ${REGIONS[r].name}.`);
    if (this.questDone) {
      for (const note of changeForReturn(this.seed, reg, this.plan)) {
        this.log(note);
        this.changes.push(`R${r + 1}: ${note}`);
      }
    }
    if (REGIONS[r].dark && !this.player.gear.has('lantern')) this.log('It is pitch dark. Without a lantern you see two steps.');
    if (REGIONS[r].cold && !this.player.gear.has('cloak')) this.log('Bitter cold: without a fur cloak you lose 1 HP every 4 turns.');
    this.updateView();
  }

  sightRadius() {
    if (this.info.dark) return this.player.gear.has('lantern') ? 8 : 2;
    return 10;
  }

  updateView() {
    const p = this.player;
    this.visible = computeVisible(this.reg.tiles, this.reg.seen, p.x, p.y, this.sightRadius());
  }

  tileAt(x, y) { return inside(x, y) ? this.reg.tiles[idx(x, y)] : 'ROCK'; }
  monsterAt(x, y) { return this.reg.monsters.find((m) => m.hp > 0 && m.x === x && m.y === y && !m.hidden) ?? null; }
  siteAt(x, y) { return this.reg.sites.find((s) => s.x === x && s.y === y) ?? null; }

  /** Can a body stand on (x, y)? `forStone` asks whether a sling stone flies over it. */
  passable(x, y, forStone) {
    const t = this.tileAt(x, y);
    if (forStone) return !T[t].opaque && !this.siteAt(x, y);
    if (this.siteAt(x, y)) return false;
    return T[t].walk && t !== 'DOWN' && t !== 'UP';
  }

  damage() { return 2 + (this.player.gear.has('axe') ? 1 : 0); }

  hurtPlayer(n, why) {
    const p = this.player;
    p.hp -= n;
    this.log(`${why} (-${n} HP).`);
    if (p.hp <= 0 && !this.over) this.finish(false, why.replace(/^The |^A /, (s) => s.toLowerCase()));
  }

  finish(win, cause) {
    this.over = { win, cause, turn: this.turn, region: this.r + 1 };
    this.log(win ? 'You walk out of the pass alive. The mountain lets you go.' : `You die in region ${this.r + 1}: ${cause}.`);
  }

  // ---- the player's actions: each returns true when it took a turn ----

  move(dx, dy) {
    if (this.over) return false;
    const p = this.player;
    const x = p.x + dx;
    const y = p.y + dy;
    const t = this.tileAt(x, y);
    const m = this.monsterAt(x, y);
    if (m) return this.endTurn(this.attack(m));
    const site = this.siteAt(x, y);
    if (site) return this.endTurn(this.useSite(site));
    if (t === 'ICE') {
      if (!p.gear.has('axe')) { this.log('A wall of blue ice. An ice axe could cut through it.'); return false; }
      this.reg.tiles[idx(x, y)] = this.info.ground;
      this.log('You hack through the ice with your axe.');
      return this.endTurn(true);
    }
    if (t === 'CHASM') {
      if (!p.gear.has('rope')) { this.log('The chasm drops away into fog. You need a climbing rope.'); return false; }
      p.x = x; p.y = y;
      this.log('You lower yourself on the rope and climb across the chasm.');
      return this.endTurn(true);
    }
    if (t === 'UP') { this.enter(this.r + 1, 'up'); return this.endTurn(true, false); }
    if (t === 'DOWN') {
      if (this.r === 0) {
        if (this.questDone) { this.finish(true, 'came home'); return true; }
        this.log(`You cannot turn back yet: ${this.quest.title.toLowerCase()} first.`);
        return false;
      }
      this.enter(this.r - 1, 'down');
      return this.endTurn(true, false);
    }
    if (!T[t].walk) {
      if (t === 'DROP') this.log('A sheer drop. One step more and you fall.');
      return false;
    }
    p.x = x; p.y = y;
    this.pickUp();
    return this.endTurn(true);
  }

  attack(m) {
    const def = MONSTERS[m.kind];
    const n = this.damage();
    m.hp -= n;
    m.awake = true;
    if (m.hp <= 0) {
      this.kills += 1;
      this.log(`You strike the ${def.name} down.`);
    } else this.log(`You hit the ${def.name} (${m.hp}/${m.maxHp} left).`);
    if (m.kind === 'beast' && m.hp > 0 && m.hp <= m.maxHp / 2) {
      m.hp = 0;
      this.completeQuest();
    }
    return true;
  }

  /** Shove the foe in (dx, dy) one tile: over a drop it falls; into something solid it is stunned and hurt. */
  shove(dx, dy) {
    if (this.over) return false;
    const p = this.player;
    const m = this.monsterAt(p.x + dx, p.y + dy);
    if (!m) { this.log('Nothing there to shove.'); return false; }
    const def = MONSTERS[m.kind];
    if (def.heavy) { this.log(`The ${def.name} is far too heavy to shove.`); return false; }
    const x = m.x + dx;
    const y = m.y + dy;
    const t = this.tileAt(x, y);
    if (t === 'DROP' || t === 'CHASM') {
      m.hp = 0;
      this.kills += 1;
      this.log(`You shove the ${def.name} over the edge. It is gone.`);
    } else if (this.passable(x, y, false) && !this.monsterAt(x, y)) {
      m.x = x; m.y = y;
      m.stun = 1;
      this.log(`You shove the ${def.name} back; it staggers and loses its turn.`);
    } else {
      m.hp -= 1;
      m.stun = 2;
      this.log(`You slam the ${def.name} into the ${T[t].name}: stunned for 2 turns.`);
      if (m.hp <= 0) { this.kills += 1; this.log(`The ${def.name} does not get up.`); }
    }
    m.aim = null;
    m.windup = null;
    return this.endTurn(true);
  }

  eatHerb() {
    if (this.over) return false;
    const p = this.player;
    if (p.herbs === 0) { this.log('You have no healing herbs.'); return false; }
    p.herbs -= 1;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + 7);
    this.log(`You chew a bitter herb (+${p.hp - before} HP).`);
    return this.endTurn(true);
  }

  wait() {
    if (this.over) return false;
    return this.endTurn(true);
  }

  pickUp() {
    const p = this.player;
    const items = this.reg.items;
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const it = items[i];
      if (it.x !== p.x || it.y !== p.y) continue;
      items.splice(i, 1);
      if (it.kind === 'gear') {
        p.gear.add(it.id);
        this.log(`You take the ${GEAR[it.id].name}: ${GEAR[it.id].does}.`);
        if (it.id === 'lantern' && this.info.dark) this.updateView();
      } else if (it.kind === 'herb') {
        p.herbs += 1;
        this.log('You gather a healing herb (E to eat, +7 HP).');
      } else if (it.kind === 'clue') {
        this.clueKnown = true;
        this.log(`A rune-stone, carved by the old wardens: "${this.clueText()}". This clue is true.`);
      } else if (it.kind === 'rumor') {
        this.rumorKnown = true;
        this.log(`A traveller's scrawl: "${this.rumorText()}". Scrawls lie.`);
      }
    }
  }

  clueText() {
    const name = this.quest.names[this.plan.trueSite];
    return `${this.quest.verb[0].toUpperCase()}${this.quest.verb.slice(1)} the ${name}, none other`;
  }

  rumorText() {
    return `It is the ${this.quest.names[this.plan.falseSite]}. Trust me`;
  }

  useSite(site) {
    const q = this.quest;
    const name = q.names[site.i];
    if (site.opened) { this.log(`The ${name} is spent.`); return false; }
    const isTrue = site.i === this.plan.trueSite;
    if (this.plan.quest === 'curse') {
      site.hits += 1;
      if (site.hits < 3) { this.log(`You strike the ${name} (${site.hits}/3).`); return true; }
    }
    site.opened = true;
    if (this.plan.quest === 'beast') {
      if (isTrue) {
        const beast = this.reg.monsters.find((m) => m.kind === 'beast');
        if (beast && beast.hidden) { beast.hidden = false; beast.awake = true; }
        this.log('Fresh tracks and hot breath: the Gloam Stag is here. Wound it badly and it will flee.');
      } else this.ambush(site, 'rockback', `The ${name} is empty but for a rockback, and it wakes.`);
      return true;
    }
    if (isTrue) this.completeQuest();
    else this.ambush(site, 'wight', `Wrong ${q.site}! The ${name} was a ward, and wights pour out.`);
    return true;
  }

  ambush(site, kind, text) {
    this.log(text);
    const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [site.x + dx, site.y + dy])
      .filter(([x, y]) => this.passable(x, y, false) && !this.monsterAt(x, y) && !(x === this.player.x && y === this.player.y));
    for (const [x, y] of spots.slice(0, kind === 'wight' ? 2 : 1)) {
      const m = makeMonster(kind, x, y);
      m.awake = true;
      this.reg.monsters.push(m);
    }
  }

  completeQuest() {
    if (this.questDone) return;
    this.questDone = true;
    this.log(this.quest.done);
    this.log('The mountain answers: the pass below is changing.');
    for (const note of changeForReturn(this.seed, this.reg, this.plan)) this.changes.push(`R${this.r + 1}: ${note}`);
  }

  /** After the player acts: the monsters act, the cold bites, the view updates. */
  endTurn(took, monstersMove = true) {
    if (!took) return false;
    this.turn += 1;
    if (monstersMove && !this.over) monstersAct(this);
    if (!this.over && this.info.cold && !this.player.gear.has('cloak') && this.turn % 4 === 0) this.hurtPlayer(1, 'The cold bites through your clothes');
    this.reg.monsters = this.reg.monsters.filter((m) => m.hp > 0 || m.hidden);
    this.updateView();
    return true;
  }

  // ---- what the panel shows ----

  /** Short lines naming the real choices in front of the player this turn. */
  tactics() {
    const p = this.player;
    const out = [];
    const near = this.reg.monsters.filter((m) => m.hp > 0 && !m.hidden && Math.max(Math.abs(m.x - p.x), Math.abs(m.y - p.y)) === 1);
    for (const m of near) {
      const def = MONSTERS[m.kind];
      const dx = m.x - p.x;
      const dy = m.y - p.y;
      const beyond = this.tileAt(m.x + dx, m.y + dy);
      if (def.heavy && m.windup) out.push({ tone: 'bad', text: `${def.name} slams next turn: step off the ! tiles` });
      else if (def.heavy) out.push({ tone: 'info', text: `${def.name}: too heavy to shove; hit and step away` });
      else if (beyond === 'DROP' || beyond === 'CHASM') out.push({ tone: 'good', text: `Shift+dir: shove the ${def.name} over the drop` });
      else if (!this.passable(m.x + dx, m.y + dy, false) || this.monsterAt(m.x + dx, m.y + dy)) out.push({ tone: 'good', text: `Shift+dir: slam the ${def.name} into the ${T[beyond].name} (stun 2)` });
      else out.push({ tone: 'info', text: `${def.name} ${m.hp}hp: bump to hit for ${this.damage()}, or shove to stagger` });
    }
    for (const m of this.reg.monsters) {
      if (m.aim && m.aim.line.some((t) => t.x === p.x && t.y === p.y)) {
        out.push(p.gear.has('shield') ? { tone: 'info', text: 'Sling aimed at you: your shield blocks it' } : { tone: 'bad', text: 'Sling aimed at you: step off the * line' });
      }
    }
    if (near.length >= 2) out.push({ tone: 'bad', text: `${near.length} foes on you: back into a gap so one can reach` });
    return out.slice(0, 4);
  }
}
