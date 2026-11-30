// Shadow beasts, elite beasts and ash bats: spawn, chase, attack, die.
// Beasts fear campfire light; elites do not, they only slow down inside it.
import { BAT, BEAST, CAMPFIRE_LIGHT, WORLD_H, WORLD_W } from './config.js';

export function spawnBeast(state, elite) {
  // Appear at a map edge, far from the keeper, so the camera warns the player first.
  const side = Math.floor(state.rng() * 4);
  let x = 0;
  let y = 0;
  if (side === 0) { x = state.rng() * WORLD_W; y = 30; }
  else if (side === 1) { x = state.rng() * WORLD_W; y = WORLD_H - 30; }
  else if (side === 2) { x = 30; y = state.rng() * WORLD_H; }
  else { x = WORLD_W - 30; y = state.rng() * WORLD_H; }
  const dx = x - state.player.x;
  const dy = y - state.player.y;
  if (Math.hypot(dx, dy) < 480) {
    x = (x + WORLD_W / 2) % WORLD_W;
    y = (y + WORLD_H / 2) % WORLD_H;
  }
  state.beasts.push({
    x, y, hp: elite ? BEAST.eliteHp : BEAST.hp, maxHp: elite ? BEAST.eliteHp : BEAST.hp,
    elite, attackCooldown: 0, wobble: state.rng() * Math.PI * 2, hitFlash: 0,
  });
}

export function spawnBat(state) {
  const a = state.rng() * Math.PI * 2;
  const r = 420 + state.rng() * 160;
  state.bats.push({
    x: Math.max(20, Math.min(WORLD_W - 20, state.player.x + Math.cos(a) * r)),
    y: Math.max(20, Math.min(WORLD_H - 20, state.player.y + Math.sin(a) * r)),
    hp: BAT.hp, maxHp: BAT.hp, attackCooldown: 0, flap: state.rng() * 6,
  });
}

/** Is this point inside any lit campfire's glow? */
export function insideFireLight(state, x, y) {
  for (const f of state.campfires) {
    if (f.fuel > 0 && Math.hypot(f.x - x, f.y - y) < CAMPFIRE_LIGHT) return true;
  }
  return false;
}

function nearestWallTarget(state, b) {
  let best = null;
  let bestD = 130;
  for (const w of state.walls) {
    const d = Math.hypot(w.x - b.x, w.y - b.y);
    if (d < bestD) { bestD = d; best = w; }
  }
  return best;
}

/** One beast's brain: stalk the keeper, chew a wall in the way, shy from firelight. */
export function updateBeast(state, b, dt) {
  const p = state.player;
  b.hitFlash = Math.max(0, b.hitFlash - dt);
  b.attackCooldown = Math.max(0, b.attackCooldown - dt);
  b.wobble += dt * 3;
  const dx = p.x - b.x;
  const dy = p.y - b.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = (b.elite ? BEAST.eliteSpeed : BEAST.speed) * (insideFireLight(state, b.x, b.y) && b.elite ? 0.6 : 1);
  // A wall between beast and keeper gets chewed first.
  const wall = nearestWallTarget(state, b);
  if (wall && Math.hypot(wall.x - b.x, wall.y - b.y) < 44) {
    if (b.attackCooldown <= 0) {
      b.attackCooldown = 1.1;
      wall.hp -= b.elite ? 14 : 9;
      state.particles.push({ x: wall.x, y: wall.y - 10, vx: (state.rng() - 0.5) * 120, vy: -60, life: 0.4, maxLife: 0.4, size: 3, color: '#c98f4e', kind: 'chip' });
      if (wall.hp <= 0) {
        state.walls.splice(state.walls.indexOf(wall), 1);
        addMessage(state, '木墙被影兽啃倒了！');
      }
    }
    return;
  }
  // Ordinary beasts will not step into firelight; they pace around its edge.
  if (!b.elite && insideFireLight(state, b.x + (dx / dist) * speed * dt, b.y + (dy / dist) * speed * dt)) {
    const px = -dy / dist;
    const py = dx / dist;
    b.x += px * speed * 0.7 * dt;
    b.y += py * speed * 0.7 * dt;
    return;
  }
  // A trap underfoot snaps shut.
  for (const t of state.traps) {
    if (!t.armed) continue;
    if (Math.hypot(t.x - b.x, t.y - b.y) < 26) {
      t.armed = false;
      damageBeast(state, b, 25);
      state.particles.push({ x: b.x, y: b.y, vx: 0, vy: -40, life: 0.5, maxLife: 0.5, size: 4, color: '#ffd479', kind: 'spark' });
    }
  }
  b.x += (dx / dist) * speed * dt + Math.cos(b.wobble) * 6 * dt;
  b.y += (dy / dist) * speed * dt + Math.sin(b.wobble) * 6 * dt;
  if (dist < BEAST.radius + 18 && b.attackCooldown <= 0) {
    b.attackCooldown = BEAST.attackCooldown;
    hurtPlayer(state, b.elite ? BEAST.eliteDamage : BEAST.damage, b.x, b.y);
  }
}

/** Ash bats ignore walls and fire; they dive, bite, and wheel away. */
export function updateBat(state, b, dt) {
  const p = state.player;
  b.flap += dt * 10;
  b.attackCooldown = Math.max(0, b.attackCooldown - dt);
  const dx = p.x - b.x;
  const dy = p.y - b.y;
  const dist = Math.hypot(dx, dy) || 1;
  b.x += (dx / dist) * BAT.speed * dt;
  b.y += (dy / dist) * BAT.speed * dt + Math.sin(b.flap) * 14 * dt;
  if (dist < BAT.radius + 16 && b.attackCooldown <= 0) {
    b.attackCooldown = 0.9;
    hurtPlayer(state, BAT.damage, b.x, b.y);
  }
}

export function damageBeast(state, b, amount) {
  b.hp -= amount;
  b.hitFlash = 0.15;
  state.floaters.push({ x: b.x, y: b.y - 26, text: `-${amount}`, color: '#ff6b6b', life: 0.8, maxLife: 0.8 });
  for (let i = 0; i < 5; i += 1) {
    state.particles.push({ x: b.x, y: b.y, vx: (state.rng() - 0.5) * 200, vy: -30 - state.rng() * 80, life: 0.35, maxLife: 0.35, size: 3, color: '#8b7ff0', kind: 'spark' });
  }
  if (b.hp <= 0) {
    state.beasts.splice(state.beasts.indexOf(b), 1);
    state.stats.kills += 1;
    for (let i = 0; i < 14; i += 1) {
      state.particles.push({ x: b.x, y: b.y, vx: (state.rng() - 0.5) * 140, vy: -20 - state.rng() * 120, life: 0.7, maxLife: 0.7, size: 3 + state.rng() * 3, color: '#5a4fcf', kind: 'ember' });
    }
    if (b.elite) addMessage(state, '精英影兽被击溃了！');
  }
}

export function damageBat(state, b, amount) {
  b.hp -= amount;
  state.floaters.push({ x: b.x, y: b.y - 18, text: `-${amount}`, color: '#ff6b6b', life: 0.8, maxLife: 0.8 });
  if (b.hp <= 0) {
    state.bats.splice(state.bats.indexOf(b), 1);
    state.stats.kills += 1;
  }
}

/** The keeper takes a hit: health down, red flash, screen shake. */
export function hurtPlayer(state, amount, fromX, fromY) {
  const p = state.player;
  p.hp -= amount;
  state.hurtFlash = 0.35;
  state.shake = 7;
  const dx = p.x - fromX;
  const dy = p.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  p.x += (dx / d) * 14;
  p.y += (dy / d) * 14;
  state.floaters.push({ x: p.x, y: p.y - 30, text: `-${amount}`, color: '#ff4d4d', life: 0.9, maxLife: 0.9 });
  if (p.hp <= 0) {
    p.hp = 0;
    if (state.screen !== 'play') { p.hp = 1; return; }
    state.screen = 'over';
    state.overReason = '影兽的利爪终结了这一夜';
  }
}

export function addMessage(state, text) {
  state.messages.push({ text, life: 4.5 });
  if (state.messages.length > 4) state.messages.shift();
}
