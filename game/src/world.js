// Ember Isle — the world: one seeded island, 7 days, day/night, weather,
// spawning, hunger/warmth/health, and the win/lose clock. worldStep is
// the only function that moves the simulation; everything else reads state.
import {
  CAMPFIRE_FUEL_MAX, DAY_LENGTH, DAWN_START, DRAIN, DUSK_START, LIGHTHOUSE_STAGES,
  NIGHT_START, START_INV, VIEW_H, VIEW_W, WIN_DAY, WORLD_H, WORLD_W,
} from './config.js';
import { createRandom, randomInt } from './random.js';
import { createPlayer, movePlayer, updateGather, attackWithSpear, eatFood } from './player.js';
import { spawnBeast, spawnBat, updateBeast, updateBat, insideFireLight, addMessage } from './enemies.js';
import { craftRecipe, refuelCampfire, repairLighthouse, fishAtPond } from './crafting.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WIN = 4;
export const EVENT_GATHER = 8;
export const EVENT_CRAFT = 16;

export function createWorld(rng) {
  const state = {
    rng,
    time: 0,
    day: 1,
    dayTime: 8, // start just after dawn, morning light
    dayFrac: 0,
    weather: 'clear',
    weatherRoll: 0,
    nightSpawned: false,
    batTimer: 0,
    screen: 'title',
    overReason: '',
    beaconLit: false,
    player: null,
    inv: { ...START_INV },
    trees: [],
    rocks: [],
    bushes: [],
    irons: [],
    pond: { x: 0, y: 0, rx: 200, ry: 120, fish: 5 },
    campfires: [],
    walls: [],
    traps: [],
    lighthouse: { x: WORLD_W / 2, y: 150, stage: 0 },
    beasts: [],
    bats: [],
    particles: [],
    floaters: [],
    messages: [],
    stats: { gathered: 0, crafted: 0, kills: 0 },
    camera: { x: 0, y: 0 },
    shake: 0,
    hurtFlash: 0,
    fishCooldown: 0,
    mouseWorldX: 0,
    mouseWorldY: 0,
    groundDots: [],
    flowers: [],
  };
  generateIsland(state);
  state.player = createPlayer(WORLD_W / 2, WORLD_H * 0.62);
  return state;
}

/** Scatter the island: trees, rocks, bushes, iron, pond, ground texture dots. */
function generateIsland(state) {
  const rng = state.rng;
  const placed = [{ x: WORLD_W / 2, y: 150, r: 120 }]; // lighthouse clearing
  const farEnough = (x, y, r) => placed.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + r);
  const place = (list, count, r, make) => {
    let guard = 0;
    while (list.length < count && guard < 600) {
      guard += 1;
      const x = 90 + rng() * (WORLD_W - 180);
      const y = 260 + rng() * (WORLD_H - 360);
      if (!farEnough(x, y, r)) continue;
      placed.push({ x, y, r });
      list.push(make(x, y));
    }
  };
  place(state.trees, 46, 34, (x, y) => ({ x, y, hp: 3, maxHp: 3, alive: true, sway: rng() * 6 }));
  place(state.rocks, 26, 30, (x, y) => ({ x, y, hp: 4, maxHp: 4, alive: true }));
  place(state.bushes, 20, 26, (x, y) => ({ x, y, berries: 3, regrow: 0, alive: true }));
  place(state.irons, 7, 28, (x, y) => ({ x, y, hp: 5, maxHp: 5, alive: true }));
  // The pond sits low on the island, away from the lighthouse.
  state.pond.x = WORLD_W * (0.22 + rng() * 0.12);
  state.pond.y = WORLD_H * (0.72 + rng() * 0.1);
  for (let i = 0; i < 260; i += 1) {
    state.groundDots.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      r: 2 + rng() * 5, shade: rng(),
    });
  }
  const flowerColors = ['#e5484d', '#ffd479', '#c77dff', '#ffffff'];
  for (let i = 0; i < 90; i += 1) {
    state.flowers.push({
      x: 40 + rng() * (WORLD_W - 80), y: 300 + rng() * (WORLD_H - 340),
      color: flowerColors[Math.floor(rng() * flowerColors.length)],
      phase: rng() * 6,
    });
  }
}

export function resetWorld(state) {
  const fresh = createWorld(state.rng);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}

/** Fraction of the current day, 0 at dawn, 1 at the next dawn. */
export function dayFraction(state) {
  return state.dayTime / DAY_LENGTH;
}

export function isNight(state) {
  const f = dayFraction(state);
  return f >= NIGHT_START && f < DAWN_START;
}

export function isDusk(state) {
  const f = dayFraction(state);
  return f >= DUSK_START && f < NIGHT_START;
}

function rollWeather(state) {
  if (state.day <= 2) { state.weather = 'clear'; return; }
  const roll = state.rng();
  state.weather = roll < 0.32 ? 'ashrain' : roll < 0.52 ? 'fog' : 'clear';
  if (state.weather === 'ashrain') addMessage(state, `第 ${state.day} 天：火山灰雨来了，视野和体温都在掉`);
  else if (state.weather === 'fog') addMessage(state, `第 ${state.day} 天：浓雾漫上小岛`);
}

function spawnNightBeasts(state) {
  const count = Math.min(6, 1 + Math.floor(state.day / 2));
  for (let i = 0; i < count; i += 1) spawnBeast(state, false);
  if (state.day >= 3) spawnBeast(state, true);
  addMessage(state, `夜幕降临：${count + (state.day >= 3 ? 1 : 0)} 只影兽从黑暗里走出来`);
}

/** Advance the world one fixed step. Returns an event bitmask. */
export function worldStep(state, input, dt) {
  let events = 0;
  const p = state.player;
  if (state.screen === 'over' || state.screen === 'win') return events;

  state.time += dt;
  const prevFrac = dayFraction(state);
  state.dayTime += dt;
  if (state.dayTime >= DAY_LENGTH) {
    state.dayTime -= DAY_LENGTH;
    state.day += 1;
    state.nightSpawned = false;
    // Dawn burns the beasts away in embers.
    for (const b of [...state.beasts]) {
      for (let i = 0; i < 8; i += 1) {
        state.particles.push({ x: b.x, y: b.y, vx: (state.rng() - 0.5) * 100, vy: -40 - state.rng() * 80, life: 0.6, maxLife: 0.6, size: 3, color: '#ff9d45', kind: 'ember' });
      }
    }
    state.beasts = [];
    state.bats = [];
    if (state.day > WIN_DAY) {
      if (state.screen === 'play') {
        if (state.beaconLit) {
          state.screen = 'win';
          state.winReason = '灯塔的光引来了救援船';
          return EVENT_WIN;
        }
        state.screen = 'over';
        state.overReason = '第 7 天黎明：救援船没有看到灯塔的光';
        return EVENT_OVER;
      }
      state.day = 1; // title backdrop just keeps cycling
    }
    rollWeather(state);
    if (state.day === 3) addMessage(state, '第 3 天起，夜里会出现精英影兽');
    if (state.day === 5) addMessage(state, '第 5 天起，火山灰雨会更频繁');
  }
  const frac = dayFraction(state);
  state.dayFrac = frac;

  // Nightfall spawns the hunt once per night.
  if (!state.nightSpawned && prevFrac < NIGHT_START && frac >= NIGHT_START) {
    state.nightSpawned = true;
    spawnNightBeasts(state);
  }

  // Ash bats ride the ash rain.
  if (state.weather === 'ashrain') {
    state.batTimer -= dt;
    if (state.batTimer <= 0 && state.bats.length < 3) {
      state.batTimer = 12;
      spawnBat(state);
    }
  }

  // --- player ---
  p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  p.swing = Math.max(0, p.swing - dt);
  state.fishCooldown = Math.max(0, state.fishCooldown - dt);
  state.mouseWorldX = input.mouseWorldX;
  state.mouseWorldY = input.mouseWorldY;
  if (input.slot) {
    if (input.slot === '1') p.tool = 'axe';
    else if (input.slot === '2' && p.hasSpear) p.tool = 'spear';
    else if (input.slot === '3') { if (eatFood(state, 'berry')) events |= EVENT_GATHER; }
    else if (input.slot === '4') { if (eatFood(state, 'roasted') || eatFood(state, 'fish')) events |= EVENT_GATHER; }
    input.slot = null;
  }
  movePlayer(state, input, dt);
  const gathered = updateGather(state, input, dt);
  if (gathered) events |= EVENT_GATHER;
  if (input.usePressed && p.tool === 'spear') {
    if (attackWithSpear(state)) events |= EVENT_HIT;
  }
  if (input.interactPressed) {
    input.interactPressed = false;
    const msg = repairLighthouse(state) || refuelCampfire(state) || fishAtPond(state);
    if (msg) addMessage(state, msg);
  }
  if (input.craftId) {
    const msg = craftRecipe(state, input.craftId);
    input.craftId = null;
    if (msg) {
      events |= EVENT_CRAFT;
      addMessage(state, msg);
    }
  }

  // --- hunger / warmth / health: the two clocks that kill you ---
  p.hunger = Math.max(0, p.hunger - DRAIN.hungerPerSec * dt);
  const nearFire = insideFireLight(state, p.x, p.y);
  if (nearFire) {
    p.warmth = Math.min(100, p.warmth + DRAIN.warmthNearFirePerSec * dt);
  } else if (isNight(state)) {
    p.warmth = Math.max(0, p.warmth - DRAIN.warmthNightPerSec * dt);
  } else if (state.weather === 'ashrain') {
    p.warmth = Math.max(0, p.warmth - DRAIN.warmthAshPerSec * dt);
  }
  if (p.hunger <= 0) {
    p.hp -= DRAIN.healthStarvePerSec * dt;
    if (p.hp <= 0) {
      p.hp = 0;
      if (state.screen !== 'play') { p.hp = 1; }
      else { state.screen = 'over'; state.overReason = '饥饿先于黎明到来'; return EVENT_OVER; }
    }
  }
  if (p.warmth <= 0) {
    p.hp -= DRAIN.healthFreezePerSec * dt;
    if (p.hp <= 0) {
      p.hp = 0;
      if (state.screen !== 'play') { p.hp = 1; }
      else { state.screen = 'over'; state.overReason = '寒冷先于黎明到来'; return EVENT_OVER; }
    }
  }
  if (p.hunger > 60 && p.warmth > 40 && p.hp > 0 && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + DRAIN.healthRegenPerSec * dt);
  }

  // --- campfires burn down; bushes and ponds regrow ---
  for (const f of state.campfires) {
    if (f.fuel > 0) {
      f.fuel -= dt;
      if (state.rng() < dt * 14) {
        state.particles.push({ x: f.x + (state.rng() - 0.5) * 16, y: f.y - 6, vx: (state.rng() - 0.5) * 12, vy: -34 - state.rng() * 30, life: 0.9, maxLife: 0.9, size: 2 + state.rng() * 2.5, color: state.rng() < 0.5 ? '#ff9d45' : '#ffd479', kind: 'ember' });
      }
    }
  }
  for (const b of state.bushes) {
    if (b.berries < 3) {
      b.regrow -= dt;
      if (b.regrow <= 0) { b.berries = 3; b.regrow = 0; }
    }
  }
  if (state.pond.fish < 5 && state.rng() < dt * 0.008) state.pond.fish += 1;

  // --- enemies ---
  for (const b of [...state.beasts]) updateBeast(state, b, dt);
  for (const b of [...state.bats]) updateBat(state, b, dt);
  if (state.screen === 'over') return events | EVENT_OVER;

  // --- particles, floaters, messages, shake ---
  for (const pt of [...state.particles]) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.kind === 'ember') pt.vy -= 12 * dt;
    if (pt.kind === 'chip') pt.vy += 260 * dt;
    if (pt.life <= 0) state.particles.splice(state.particles.indexOf(pt), 1);
  }
  for (const fl of [...state.floaters]) {
    fl.life -= dt;
    fl.y -= 26 * dt;
    if (fl.life <= 0) state.floaters.splice(state.floaters.indexOf(fl), 1);
  }
  for (const m of [...state.messages]) {
    m.life -= dt;
    if (m.life <= 0) state.messages.splice(state.messages.indexOf(m), 1);
  }
  state.shake = Math.max(0, state.shake - dt * 22);
  state.hurtFlash = Math.max(0, state.hurtFlash - dt);

  // Camera follows the keeper, clamped to the island.
  state.camera.x = Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2));
  state.camera.y = Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2));
  return events;
}
