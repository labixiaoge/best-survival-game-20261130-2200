// The keeper Ash: movement, gathering, tool attacks, eating.
// All of it reads one state object, so world.js stays the conductor.
import { AXES, GATHER_RANGE, PLAYER_RADIUS, PLAYER_SPEED, SPEARS, STEP, WORLD_H, WORLD_W, FOOD } from './config.js';
import { damageBeast, damageBat } from './enemies.js';

export function createPlayer(x, y) {
  return {
    x, y, hp: 100, maxHp: 100, hunger: 100, warmth: 100,
    dirX: 0, dirY: 1, facing: 1,
    axeTier: 0, hasSpear: false, ironSpear: false,
    tool: 'axe', // axe | spear | berry | roasted
    attackCooldown: 0, swing: 0, swingAngle: 0,
    gatherTarget: null, gatherProgress: 0,
    moving: false,
  };
}

/** Move with WASD, pushed out of trees, rocks, walls and the lighthouse. */
export function movePlayer(state, input, dt) {
  const p = state.player;
  const len = Math.hypot(input.moveX, input.moveY);
  p.moving = len > 0.1;
  if (!p.moving) return;
  const nx = input.moveX / (len || 1);
  const ny = input.moveY / (len || 1);
  p.dirX = nx;
  p.dirY = ny;
  p.facing = nx !== 0 ? Math.sign(nx) : p.facing;
  const speed = PLAYER_SPEED * (state.dayFrac >= 0.95 || state.dayFrac < 0.08 ? 1 : 1);
  p.x += nx * speed * dt;
  p.y += ny * speed * dt;
  p.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_W - PLAYER_RADIUS, p.x));
  p.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_H - PLAYER_RADIUS, p.y));
  collideCircle(state, p);
}

/** Circle-vs-circle push-out against solid nodes and structures. */
function collideCircle(state, p) {
  const solids = [];
  for (const t of state.trees) if (t.alive) solids.push({ x: t.x, y: t.y, r: 20 });
  for (const r of state.rocks) if (r.alive) solids.push({ x: r.x, y: r.y, r: 24 });
  for (const r of state.irons) if (r.alive) solids.push({ x: r.x, y: r.y, r: 22 });
  for (const w of state.walls) solids.push({ x: w.x, y: w.y, r: 22 });
  solids.push({ x: state.lighthouse.x, y: state.lighthouse.y, r: 46 });
  for (const s of solids) {
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy);
    const min = s.r + PLAYER_RADIUS - 4;
    if (d > 0.01 && d < min) {
      p.x = s.x + (dx / d) * min;
      p.y = s.y + (dy / d) * min;
    }
  }
}

/** Nearest gatherable node within `maxDist` (default: gather range). */
export function nearestGatherable(state, maxDist = GATHER_RANGE) {
  const p = state.player;
  let best = null;
  let bestD = maxDist;
  const consider = (list, kind) => {
    for (const n of list) {
      if (!n.alive) continue;
      if (kind === 'bush' && n.berries <= 0) continue;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < bestD) { bestD = d; best = { node: n, kind }; }
    }
  };
  consider(state.trees, 'tree');
  consider(state.rocks, 'rock');
  consider(state.bushes, 'bush');
  consider(state.irons, 'iron');
  return best;
}

/**
 * Hold-to-gather: each hit takes AXES[axeTier].gatherTime seconds and drops
 * one resource; a felled tree or shattered rock drops a bonus. Returns an
 * event name for the caller to announce, or null.
 */
export function updateGather(state, input, dt) {
  const p = state.player;
  if (p.tool !== 'axe' || !input.use) {
    p.gatherTarget = null;
    p.gatherProgress = 0;
    return null;
  }
  const target = nearestGatherable(state);
  if (!target) {
    p.gatherTarget = null;
    p.gatherProgress = 0;
    return null;
  }
  // Never gather through the air: the node must really be in reach.
  if (Math.hypot(target.node.x - p.x, target.node.y - p.y) > GATHER_RANGE) {
    p.gatherTarget = null;
    p.gatherProgress = 0;
    return null;
  }
  p.gatherTarget = target;
  p.gatherProgress += dt / AXES[p.axeTier].gatherTime;
  p.swing = Math.max(p.swing, 0.12);
  if (p.gatherProgress < 1) return null;
  p.gatherProgress = 0;
  const n = target.node;
  let gained = null;
  if (target.kind === 'tree') {
    n.hp -= 1;
    state.inv.wood += 1;
    gained = 'wood';
    spawnChips(state, n.x, n.y, '#c98f4e');
    if (n.hp <= 0) { n.alive = false; state.inv.wood += 2; addFloater(state, n.x, n.y - 20, '+2 木材', '#c98f4e'); }
  } else if (target.kind === 'rock') {
    n.hp -= 1;
    state.inv.stone += 1;
    gained = 'stone';
    spawnChips(state, n.x, n.y, '#9aa0a8');
    if (n.hp <= 0) { n.alive = false; state.inv.stone += 2; addFloater(state, n.x, n.y - 20, '+2 石料', '#9aa0a8'); }
  } else if (target.kind === 'bush') {
    n.berries -= 1;
    n.regrow = 60;
    state.inv.berry += 1;
    gained = 'berry';
    spawnChips(state, n.x, n.y, '#e5484d');
  } else if (target.kind === 'iron') {
    n.hp -= 1;
    state.inv.iron += 1;
    gained = 'iron';
    spawnChips(state, n.x, n.y, '#c8d2dc');
    if (n.hp <= 0) { n.alive = false; state.inv.iron += 2; addFloater(state, n.x, n.y - 20, '+2 铁矿', '#c8d2dc'); }
  }
  if (gained) {
    state.stats.gathered += 1;
    addFloater(state, n.x, n.y - 34, '+1 ' + { wood: '木材', stone: '石料', berry: '浆果', iron: '铁矿' }[gained], '#ffd479');
  }
  return gained;
}

/** Spear swing: hits every beast and bat inside range and arc. */
export function attackWithSpear(state) {
  const p = state.player;
  if (!p.hasSpear || p.attackCooldown > 0) return false;
  const spear = SPEARS[p.ironSpear ? 1 : 0];
  p.attackCooldown = 0.45;
  p.swing = 0.22;
  p.swingAngle = Math.atan2(state.mouseWorldY - p.y, state.mouseWorldX - p.x);
  let hitAny = false;
  for (const b of state.beasts) {
    if (Math.hypot(b.x - p.x, b.y - p.y) < spear.range + 18) {
      damageBeast(state, b, spear.damage);
      hitAny = true;
    }
  }
  for (const b of state.bats) {
    if (Math.hypot(b.x - p.x, b.y - p.y) < spear.range + 14) {
      damageBat(state, b, spear.damage);
      hitAny = true;
    }
  }
  return hitAny;
}

/** Eat from the hotbar: berries, roasted berries, fish. */
export function eatFood(state, kind) {
  const p = state.player;
  if (kind === 'berry' && state.inv.berry > 0) {
    state.inv.berry -= 1;
    p.hunger = Math.min(100, p.hunger + FOOD.berry);
    addFloater(state, p.x, p.y - 30, `+${FOOD.berry} 饥饿`, '#ffb347');
    return true;
  }
  if (kind === 'roasted' && state.inv.roasted > 0) {
    state.inv.roasted -= 1;
    p.hunger = Math.min(100, p.hunger + FOOD.roasted);
    addFloater(state, p.x, p.y - 30, `+${FOOD.roasted} 饥饿`, '#f28c38');
    return true;
  }
  if (kind === 'fish' && state.inv.fish > 0) {
    state.inv.fish -= 1;
    p.hunger = Math.min(100, p.hunger + FOOD.fish);
    p.hp = Math.min(p.maxHp, p.hp + 6);
    addFloater(state, p.x, p.y - 30, `+${FOOD.fish} 饥饿 +6 生命`, '#5aa9e6');
    return true;
  }
  return false;
}

export function spawnChips(state, x, y, color) {
  for (let i = 0; i < 7; i += 1) {
    state.particles.push({
      x, y,
      vx: (state.rng() - 0.5) * 160, vy: -40 - state.rng() * 90,
      life: 0.5, maxLife: 0.5, size: 2 + state.rng() * 3, color, kind: 'chip',
    });
  }
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}
