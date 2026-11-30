// Deterministic screenshot scenes: each one plays the real rules forward
// from a fresh seeded world, steered by a small autopilot, so the frame
// is what a short game really looks like — and the same seed always
// paints the same frame.
import { DAY_LENGTH, STEP } from './config.js';
import { resetWorld, worldStep } from './world.js';
import { nearestGatherable } from './player.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** Drive the keeper toward a point; returns the input for one tick. */
function steerTo(state, tx, ty) {
  const p = state.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 12) return { moveX: 0, moveY: 0 };
  return { moveX: dx / d, moveY: dy / d };
}

/**
 * One autopilot tick: gather the nearest node, build a campfire and better
 * tools when affordable, stand by the fire at night, spear beasts in range.
 */
function autopilotTick(state, input) {
  const p = state.player;
  input.moveX = 0;
  input.moveY = 0;
  input.use = false;
  input.usePressed = false;
  input.mouseWorldX = p.x + 60;
  input.mouseWorldY = p.y;
  // Craft in priority order: fire first, then tools. Roasted berries wait
  // until the fire is lit and there is wood to spare — never eat the
  // campfire's timber.
  if (!state.campfires.length && state.inv.wood >= 5 && state.inv.stone >= 3) {
    input.craftId = 'campfire';
    return;
  }
  if (p.axeTier === 0 && state.inv.wood >= 3 && state.inv.stone >= 2) {
    input.craftId = 'stoneAxe';
    return;
  }
  if (!p.hasSpear && state.inv.wood >= 3 && state.inv.stone >= 1) {
    input.craftId = 'spear';
    return;
  }
  if (state.campfires.length && state.inv.berry >= 2 && state.inv.wood >= 6 && state.inv.roasted < 2) {
    input.craftId = 'roasted';
    return;
  }
  // At night, hold the firelight and spear anything that comes close.
  if (state.dayFrac >= 0.7 && state.campfires.length) {
    const f = state.campfires[0];
    const dFire = Math.hypot(f.x - p.x, f.y - p.y);
    const nearBeast = state.beasts.find((b) => Math.hypot(b.x - p.x, b.y - p.y) < 90);
    if (nearBeast && p.hasSpear) {
      p.tool = 'spear';
      input.usePressed = true;
      input.mouseWorldX = nearBeast.x;
      input.mouseWorldY = nearBeast.y;
      return;
    }
    if (dFire > 70) {
      const s = steerTo(state, f.x, f.y);
      input.moveX = s.moveX;
      input.moveY = s.moveY;
    }
    return;
  }
  // Day: walk to the nearest node (however far) and gather it.
  const target = nearestGatherable(state, 900);
  if (!target) return;
  const d = Math.hypot(target.node.x - p.x, target.node.y - p.y);
  if (d > 70) {
    const s = steerTo(state, target.node.x, target.node.y);
    input.moveX = s.moveX;
    input.moveY = s.moveY;
  } else {
    p.tool = 'axe';
    input.use = true;
  }
}

function runSeconds(state, seconds, pilot) {
  const input = {
    moveX: 0, moveY: 0, use: false, usePressed: false,
    interactPressed: false, slot: null, craftId: null,
    mouseWorldX: state.player.x + 60, mouseWorldY: state.player.y,
  };
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (pilot) autopilotTick(state, input);
    worldStep(state, input, SAMPLE);
    if (state.screen === 'over' || state.screen === 'win') break;
  }
}

/**
 * Set `state` to the named scene and return the screen to draw.
 * cover = dusk: full HUD, a lit campfire, gathered wood, a beast at the edge.
 */
export function stageShot(name, state) {
  resetWorld(state);
  state.screen = 'play';
  if (name === 'start') {
    runSeconds(state, 6, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'day') {
    runSeconds(state, 52, true);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    runSeconds(state, 46, true);
    // Jump to dusk and let the night hunt begin around the fire.
    state.dayTime = DAY_LENGTH * 0.66;
    runSeconds(state, 24, true);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: the tower lit at dawn on day 7, the rescue almost here.
  // Stand the keeper by the lighthouse so the lit tower is in frame.
  state.day = 7;
  state.dayTime = DAY_LENGTH * 0.99;
  state.lighthouse.stage = 4;
  state.beaconLit = true;
  state.player.x = state.lighthouse.x + 30;
  state.player.y = state.lighthouse.y + 190;
  state.inv.wood = 12;
  state.inv.stone = 8;
  state.inv.iron = 4;
  state.inv.roasted = 2;
  runSeconds(state, 5, false);
  return { screen: SCREEN_PLAY, best: 7 };
}
