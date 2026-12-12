// Starts a run (seed from ?seed=, else random), wires the keys to the rules and redraws each turn.
// ?shot=<name> stages one of the screenshot scenes in shots.js instead of taking input.
import { CREDITS } from './data.js';
import { Game } from './game.js';
import { bindKeys } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const el = {
  map: document.getElementById('map'),
  panel: document.getElementById('panel'),
  log: document.getElementById('log'),
  end: document.getElementById('end'),
  status: document.getElementById('status'),
};
document.getElementById('credits').textContent = CREDITS;

const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let game = new Game(Number.isFinite(seedParam) ? seedParam : Math.floor(Math.random() * 1e6));

const shot = params.get('shot');
if (shot) {
  game = stageShot(shot, game.seed);
  render(game, el);
  document.body.dataset.ready = '1';
} else {
  render(game, el);
  bindKeys((name, dx, dy) => {
    if (name === 'newrun') { if (game.over) game = new Game(game.seed + 1); }
    else if (name === 'retry') { if (game.over) game = new Game(game.seed); }
    else if (name === 'move') game.move(dx, dy);
    else if (name === 'shove') game.shove(dx, dy);
    else if (name === 'wait') game.wait();
    else if (name === 'herb') game.eatHerb();
    render(game, el);
  });
}
