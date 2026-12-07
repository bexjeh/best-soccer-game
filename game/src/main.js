// Harbor Cup — entry point: creates the world, runs the fixed-timestep
// loop at 60 Hz, and draws every frame. Query params select the staged
// screenshot scenes (?shot=1|2|3&seed=N) or the scripted self-test
// (?selftest=1). No network, no storage, no dependencies.
import { CANVAS_W, CANVAS_H, TICK } from './config.js';
import { createWorld, updateWorld } from './world.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { parseQuery, stageShot, runSelfTest } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const query = parseQuery();
if (query.shot >= 1 && query.shot <= 3) document.body.classList.add('shot');
const world = createWorld(query.seed);
const input = createInput(canvas);

if (query.shot >= 1 && query.shot <= 3) {
  stageShot(world, query.shot, null);
}

let selfTest = null;
if (query.selftest) {
  // A shortened match for the scripted playthrough.
  world.elapsed = 0;
  selfTest = runSelfTest(world, input, TICK);
}

let accumulator = 0;
let last = performance.now();
let running = true;

function frame(now) {
  if (!running) return;
  accumulator += Math.min(250, now - last);
  last = now;
  let guard = 0;
  while (accumulator >= TICK && guard < 5) {
    if (selfTest) {
      running = selfTest.update();
      if (!running) break;
    }
    updateWorld(world, input);
    accumulator -= TICK;
    guard += 1;
  }
  // Staged shots render one frozen frame: no simulation ticks advance.
  if (query.shot >= 1 && query.shot <= 3) {
    render(ctx, world);
    return; // single static frame; the screenshot tool captures it
  }
  render(ctx, world);
  if (running) requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// A tiny status line for humans opening the page: score, clock, phase.
const status = document.getElementById('status');
if (status) {
  setInterval(() => {
    status.textContent = `Harbor Gulls ${world.score.home} - ${world.score.away} Ember Foxes · ${world.phase} · WASD move, SPACE shoot, K pass, L tackle, TAB switch, T tactics`;
  }, 500);
}
