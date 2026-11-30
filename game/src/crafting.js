// Crafting, building and the lighthouse: every recipe trades one
// resource for an answer to a danger, and the tower trades all of them
// for the rescue ship.
import { CAMPFIRE_FUEL_MAX, LIGHTHOUSE_STAGES, RECIPES } from './config.js';
import { addMessage } from './enemies.js';

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

/** Does the keeper hold every material in `cost`? */
export function canAfford(state, cost) {
  for (const key of Object.keys(cost)) {
    if ((state.inv[key] || 0) < cost[key]) return false;
  }
  return true;
}

export function payCost(state, cost) {
  for (const key of Object.keys(cost)) state.inv[key] -= cost[key];
}

/** What is still missing for this recipe, for the panel's red numbers. */
export function missingFor(state, cost) {
  const missing = {};
  for (const key of Object.keys(cost)) {
    const have = state.inv[key] || 0;
    if (have < cost[key]) missing[key] = cost[key] - have;
  }
  return missing;
}

/** Is this recipe unlocked yet (tool tiers gate the better tools)? */
export function recipeUnlocked(state, recipe) {
  if (!recipe.requires) return true;
  if (recipe.requires === 'axe0') return state.player.axeTier >= 0;
  if (recipe.requires === 'axe1') return state.player.axeTier >= 1;
  if (recipe.requires === 'spear') return state.player.hasSpear;
  return true;
}

/**
 * Craft or build. Builds land in front of the keeper, toward the mouse.
 * Returns a message for the log, or null when it cannot happen.
 */
export function craftRecipe(state, id) {
  const recipe = recipeById(id);
  if (!recipe || !recipeUnlocked(state, recipe)) return null;
  if (!canAfford(state, recipe.cost)) return null;
  const p = state.player;
  if (recipe.kind === 'craft') {
    payCost(state, recipe.cost);
    if (id === 'roasted') state.inv.roasted += 1;
    if (id === 'stoneAxe') p.axeTier = 1;
    if (id === 'ironAxe') p.axeTier = 2;
    if (id === 'spear') p.hasSpear = true;
    if (id === 'ironSpear') p.ironSpear = true;
    state.stats.crafted += 1;
    return `合成了 ${recipe.name}`;
  }
  // Build: place in front of the keeper, toward the mouse cursor.
  const angle = Math.atan2(state.mouseWorldY - p.y, state.mouseWorldX - p.x);
  const bx = p.x + Math.cos(angle) * 64;
  const by = p.y + Math.sin(angle) * 64;
  if (bx < 40 || bx > 2360 || by < 40 || by > 1560) return '这里放不下';
  if (id === 'campfire') {
    for (const f of state.campfires) {
      if (Math.hypot(f.x - bx, f.y - by) < 90) return '离另一处篝火太近了';
    }
    payCost(state, recipe.cost);
    state.campfires.push({ x: bx, y: by, fuel: CAMPFIRE_FUEL_MAX });
    state.stats.crafted += 1;
    return '篝火点起来了，影兽不敢靠近';
  }
  if (id === 'wall') {
    payCost(state, recipe.cost);
    state.walls.push({ x: bx, y: by, hp: 45 });
    state.stats.crafted += 1;
    return '木墙立起来了';
  }
  if (id === 'trap') {
    payCost(state, recipe.cost);
    state.traps.push({ x: bx, y: by, armed: true });
    state.stats.crafted += 1;
    return '陷阱埋好了';
  }
  return null;
}

/** Feed a campfire 2 wood for 60 more seconds of light and warmth. */
export function refuelCampfire(state) {
  const p = state.player;
  let best = null;
  let bestD = 110;
  for (const f of state.campfires) {
    const d = Math.hypot(f.x - p.x, f.y - p.y);
    if (d < bestD) { bestD = d; best = f; }
  }
  if (!best) return null;
  if (state.inv.wood < 2) return '添柴要 2 木材';
  state.inv.wood -= 2;
  best.fuel = Math.min(CAMPFIRE_FUEL_MAX, best.fuel + 60);
  return '往篝火里添了柴';
}

/** Stand by the tower, press E, and the next stage rises — if the materials are there. */
export function repairLighthouse(state) {
  const p = state.player;
  const lh = state.lighthouse;
  if (Math.hypot(lh.x - p.x, lh.y - p.y) > 130) return null;
  if (lh.stage >= LIGHTHOUSE_STAGES.length) return '灯塔已经亮了，等黎明';
  const stage = LIGHTHOUSE_STAGES[lh.stage];
  if (!canAfford(state, stage.cost)) return '材料不够：' + stage.name;
  payCost(state, stage.cost);
  lh.stage += 1;
  state.stats.crafted += 1;
  if (lh.stage >= LIGHTHOUSE_STAGES.length) {
    state.beaconLit = true;
    return '灯塔点亮了！活到黎明，救援船就会来';
  }
  return `灯塔修好了：${stage.name}（${lh.stage}/4）`;
}

/** Fish the pond: stand at the water's edge and press E. */
export function fishAtPond(state) {
  const p = state.player;
  const pond = state.pond;
  const dx = Math.max(Math.abs(p.x - pond.x) - pond.rx, 0);
  const dy = Math.max(Math.abs(p.y - pond.y) - pond.ry, 0);
  if (Math.hypot(dx, dy) > 46) return null;
  if (pond.fish <= 0) return '这片水塘的鱼钓完了，等它们回来';
  if (state.fishCooldown > 0) return null;
  pond.fish -= 1;
  state.fishCooldown = 2.5;
  state.inv.fish += 1;
  state.stats.gathered += 1;
  return '钓到一条鲜鱼（+28 饥饿）';
}
