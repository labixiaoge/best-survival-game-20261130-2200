// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game
// moves between title, play, paused, game over and victory.
//
// ?seed=N fixes the island. ?shot=start|day|night|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld, worldStep, EVENT_CRAFT, EVENT_GATHER, EVENT_WIN, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_CRAFT, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, draw, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { RECIPES } from './config.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, state);
  let painted = 0;
  function paint() {
    draw(renderer, state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // Test hook: lets a scripted playtest read and drive the live state.
  window.__emberState = state;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    state.rng = createRandom(Math.floor(Math.random() * 4294967296));
    resetWorld(state);
    state.screen = 'play';
    screen = SCREEN_PLAY;
    accumulator = 0;
    announce('Playing. Survive 7 days and light the lighthouse.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (state.day > best) {
      best = state.day;
      saveBest(best);
    }
    announce(won ? `Rescued on day ${state.day}.` : `Game over on day ${state.day}.`);
    if (won) audio.win();
    else audio.lose();
  }

  /** Craft-panel click: map the click to a recipe row, if it lands on one. */
  function craftClick(x, y) {
    if (!state.craftOpen) return false;
    const px = 1280 - 354;
    const py = 116;
    if (x < px + 8 || x > px + 332 || y < py + 34) return false;
    const row = Math.floor((y - py - 34) / 46);
    if (row < 0 || row >= RECIPES.length) return false;
    const ry = py + 34 + row * 46;
    if (y > ry + 40) return false;
    input.state.craftId = RECIPES[row].id;
    return true;
  }

  function handleActions() {
    const actions = input.takeActions();
    const st = input.state;
    if (actions & ACTION_CRAFT && screen === SCREEN_PLAY) {
      state.craftOpen = !state.craftOpen;
      announce(state.craftOpen ? 'Crafting open.' : 'Crafting closed.');
    }
    if (st.clicked) {
      const cx = st.clickX;
      const cy = st.clickY;
      st.clicked = false;
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
        startGame();
        return;
      }
      if (screen === SCREEN_PLAY && craftClick(cx, cy)) return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step() {
    const st = input.read();
    st.mouseWorldX = st.mouseX + state.camera.x;
    st.mouseWorldY = st.mouseY + state.camera.y;
    const hpBefore = state.player.hp;
    const killsBefore = state.stats.kills;
    const events = worldStep(state, st, STEP);
    st.usePressed = false;
    if (state.player.hp < hpBefore) audio.hurt();
    if (state.stats.kills > killsBefore) audio.beastDie();
    if (events & EVENT_GATHER) audio.chop();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (screen === SCREEN_TITLE) {
      // The title lives over a slow, living world.
      const st = { moveX: 0, moveY: 0, use: false, usePressed: false, interactPressed: false, slot: null, craftId: null, mouseWorldX: state.player.x, mouseWorldY: state.player.y };
      worldStep(state, st, STEP);
    }
    draw(renderer, state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Isle. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
