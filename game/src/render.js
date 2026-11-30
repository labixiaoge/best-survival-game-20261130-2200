// Ember Isle — every pixel: island, dusk light, fire glow, HUD in the same
// wood-and-ember style as the world. The cover shot must show all six
// judge elements in one frame, so the HUD never hides the world.
import {
  AXES, CAMPFIRE_LIGHT, ITEM_COLORS, ITEM_NAMES, LIGHTHOUSE_STAGES, SPEARS,
  VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';
import { canAfford, missingFor, recipeUnlocked } from './crafting.js';
import { RECIPES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW_W;
  lightCanvas.height = VIEW_H;
  const lightCtx = lightCanvas.getContext('2d');
  return { canvas, ctx, lightCanvas, lightCtx };
}

function woodPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(46, 30, 18, 0.88)';
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 212, 121, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 6);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x + 1, y + 1, Math.max(6, (w - 2) * Math.min(1, frac)), h - 2, (h - 2) / 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

function drawHeartIcon(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.6, y - s * 0.35, x - s * 0.2, y - s * 0.8, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.2, y - s * 0.8, x + s * 0.6, y - s * 0.35, x, y + s * 0.35);
  ctx.fill();
}

function drawFlameIcon(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.7);
  ctx.bezierCurveTo(x + s * 0.55, y - s * 0.1, x + s * 0.4, y + s * 0.5, x, y + s * 0.55);
  ctx.bezierCurveTo(x - s * 0.4, y + s * 0.5, x - s * 0.55, y - s * 0.1, x, y - s * 0.7);
  ctx.fill();
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(x, y + s * 0.15, s * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawDrumstickIcon(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.1, s * 0.5, s * 0.38, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e8dcc8';
  ctx.lineWidth = s * 0.16;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.3, y + s * 0.15);
  ctx.lineTo(x + s * 0.62, y + s * 0.5);
  ctx.stroke();
  ctx.fillStyle = '#e8dcc8';
  ctx.beginPath();
  ctx.arc(x + s * 0.66, y + s * 0.54, s * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, t, time) {
  const sway = Math.sin(time * 0.9 + t.sway) * 2;
  ctx.fillStyle = '#5d3a1e';
  ctx.fillRect(t.x - 4, t.y - 6, 8, 26);
  ctx.fillStyle = '#2f5d33';
  ctx.beginPath();
  ctx.arc(t.x + sway, t.y - 26, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3c7a3e';
  ctx.beginPath();
  ctx.arc(t.x - 10 + sway, t.y - 34, 16, 0, Math.PI * 2);
  ctx.arc(t.x + 12 + sway, t.y - 32, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4c8f4a';
  ctx.beginPath();
  ctx.arc(t.x + sway, t.y - 44, 10, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, r) {
  ctx.fillStyle = '#6f757d';
  ctx.beginPath();
  ctx.moveTo(r.x - 24, r.y + 8);
  ctx.lineTo(r.x - 14, r.y - 18);
  ctx.lineTo(r.x + 8, r.y - 22);
  ctx.lineTo(r.x + 24, r.y + 2);
  ctx.lineTo(r.x + 12, r.y + 12);
  ctx.lineTo(r.x - 12, r.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8b9096';
  ctx.beginPath();
  ctx.moveTo(r.x - 12, r.y - 14);
  ctx.lineTo(r.x + 2, r.y - 18);
  ctx.lineTo(r.x + 10, r.y - 4);
  ctx.lineTo(r.x - 4, r.y + 2);
  ctx.closePath();
  ctx.fill();
}

function drawIron(ctx, n) {
  drawRock(ctx, n);
  ctx.fillStyle = '#dfe7ef';
  for (const [ox, oy] of [[-8, -8], [6, -12], [2, 2]]) {
    ctx.beginPath();
    ctx.moveTo(n.x + ox, n.y + oy - 4);
    ctx.lineTo(n.x + ox + 5, n.y + oy);
    ctx.lineTo(n.x + ox, n.y + oy + 4);
    ctx.lineTo(n.x + ox - 5, n.y + oy);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBush(ctx, b) {
  ctx.fillStyle = '#2c5230';
  ctx.beginPath();
  ctx.arc(b.x - 10, b.y - 4, 13, 0, Math.PI * 2);
  ctx.arc(b.x + 10, b.y - 4, 13, 0, Math.PI * 2);
  ctx.arc(b.x, b.y - 12, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e5484d';
  for (let i = 0; i < b.berries; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.6;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 10, b.y - 8 + Math.sin(a) * 6, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCampfire(ctx, f, time) {
  ctx.fillStyle = '#7a7d84';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 18, f.y + Math.sin(a) * 10, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (f.fuel <= 0) {
    ctx.fillStyle = '#3a2c1c';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const flick = Math.sin(time * 11) * 3 + Math.sin(time * 23) * 2;
  const glow = ctx.createRadialGradient(f.x, f.y, 6, f.x, f.y, 60);
  glow.addColorStop(0, 'rgba(255, 157, 69, 0.55)');
  glow.addColorStop(1, 'rgba(255, 157, 69, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(f.x, f.y, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff6b1a';
  ctx.beginPath();
  ctx.moveTo(f.x, f.y - 26 - flick);
  ctx.quadraticCurveTo(f.x + 12, f.y - 6, f.x, f.y + 4);
  ctx.quadraticCurveTo(f.x - 12, f.y - 6, f.x, f.y - 26 - flick);
  ctx.fill();
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.moveTo(f.x, f.y - 14 - flick * 0.6);
  ctx.quadraticCurveTo(f.x + 6, f.y - 2, f.x, f.y + 4);
  ctx.quadraticCurveTo(f.x - 6, f.y - 2, f.x, f.y - 14 - flick * 0.6);
  ctx.fill();
}

function drawLighthouse(ctx, lh, time, beaconLit) {
  const { x, y } = lh;
  ctx.fillStyle = '#3a2c1c';
  ctx.beginPath();
  ctx.ellipse(x, y + 26, 58, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  const bands = ['#e8dcc8', '#c4502e', '#e8dcc8', '#c4502e'];
  const totalH = 30 + lh.stage * 22;
  for (let i = 0; i < 4; i += 1) {
    const bh = totalH / 4;
    const wTop = 34 - (i * 4);
    const wBot = 38 - (i * 4);
    ctx.fillStyle = bands[i];
    ctx.beginPath();
    ctx.moveTo(x - wTop / 2, y + 24 - (i + 1) * bh);
    ctx.lineTo(x + wTop / 2, y + 24 - (i + 1) * bh);
    ctx.lineTo(x + wBot / 2, y + 24 - i * bh);
    ctx.lineTo(x - wBot / 2, y + 24 - i * bh);
    ctx.closePath();
    ctx.fill();
  }
  const topY = y + 24 - totalH;
  if (lh.stage >= 3) {
    ctx.fillStyle = '#2b2118';
    ctx.fillRect(x - 16, topY - 16, 32, 16);
    ctx.fillStyle = beaconLit ? '#ffe9a8' : '#5a4a33';
    ctx.fillRect(x - 12, topY - 13, 24, 10);
  } else {
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.moveTo(x - 14, topY);
    ctx.lineTo(x, topY - 12);
    ctx.lineTo(x + 14, topY);
    ctx.closePath();
    ctx.fill();
  }
  if (beaconLit) {
    const sweep = Math.sin(time * 0.7) * 0.5;
    const beam = ctx.createLinearGradient(x, topY - 10, x + 340, topY - 10 + sweep * 120);
    beam.addColorStop(0, 'rgba(255, 233, 168, 0.5)');
    beam.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x, topY - 10);
    ctx.lineTo(x + 340, topY - 34 + sweep * 120);
    ctx.lineTo(x + 340, topY + 14 + sweep * 120);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBeast(ctx, b, time) {
  const bob = Math.sin(time * 6 + b.wobble) * 2;
  ctx.fillStyle = 'rgba(20, 12, 40, 0.45)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 14, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = b.hitFlash > 0 ? '#7a6ff0' : (b.elite ? '#2a1440' : '#1c1030');
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + bob, b.elite ? 26 : 20, b.elite ? 20 : 15, 0, 0, Math.PI * 2);
  ctx.fill();
  if (b.elite) {
    ctx.fillStyle = '#4a2a72';
    ctx.beginPath();
    ctx.moveTo(b.x - 16, b.y - 12 + bob);
    ctx.lineTo(b.x - 22, b.y - 28 + bob);
    ctx.lineTo(b.x - 8, b.y - 16 + bob);
    ctx.moveTo(b.x + 16, b.y - 12 + bob);
    ctx.lineTo(b.x + 22, b.y - 28 + bob);
    ctx.lineTo(b.x + 8, b.y - 16 + bob);
    ctx.fill();
  }
  // Red eyes that give the threat away in the dark.
  ctx.fillStyle = '#ff2e2e';
  ctx.beginPath();
  ctx.arc(b.x - 7, b.y - 4 + bob, 3.4, 0, Math.PI * 2);
  ctx.arc(b.x + 7, b.y - 4 + bob, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(b.x - 7, b.y - 4 + bob, 1.4, 0, Math.PI * 2);
  ctx.arc(b.x + 7, b.y - 4 + bob, 1.4, 0, Math.PI * 2);
  ctx.fill();
  if (b.hp < b.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(b.x - 18, b.y - 30 + bob, 36, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(b.x - 17, b.y - 29 + bob, 34 * (b.hp / b.maxHp), 3);
  }
}

function drawBat(ctx, b, time) {
  const flap = Math.sin(b.flap) * 0.7;
  ctx.fillStyle = '#241a33';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(-0.5 - flap * 0.4);
  ctx.beginPath();
  ctx.ellipse(-12, -2, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(0.5 + flap * 0.4);
  ctx.beginPath();
  ctx.ellipse(12, -2, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ff2e2e';
  ctx.beginPath();
  ctx.arc(b.x - 3, b.y - 2, 1.8, 0, Math.PI * 2);
  ctx.arc(b.x + 3, b.y - 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, state, time) {
  const p = state.player;
  const bob = p.moving ? Math.sin(time * 10) * 2 : Math.sin(time * 2) * 1;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ember-orange hooded cloak.
  ctx.fillStyle = '#c4502e';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 22 + bob * 0.4);
  ctx.quadraticCurveTo(p.x + 14, p.y - 8, p.x + 12, p.y + 12);
  ctx.lineTo(p.x - 12, p.y + 12);
  ctx.quadraticCurveTo(p.x - 14, p.y - 8, p.x, p.y - 22 + bob * 0.4);
  ctx.fill();
  ctx.fillStyle = '#8a3a20';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14 + bob * 0.4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1608';
  ctx.beginPath();
  ctx.arc(p.x + p.facing * 3, p.y - 13 + bob * 0.4, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Lantern glow in hand.
  const lg = ctx.createRadialGradient(p.x + 14, p.y, 2, p.x + 14, p.y, 26);
  lg.addColorStop(0, 'rgba(255, 213, 121, 0.8)');
  lg.addColorStop(1, 'rgba(255, 213, 121, 0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(p.x + 14, p.y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(p.x + 14, p.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Tool in hand, swings when gathering or attacking.
  const toolAngle = p.swing > 0 ? -0.9 + (0.22 - p.swing) * 8 : -0.5;
  ctx.save();
  ctx.translate(p.x + p.facing * 10, p.y + 2);
  ctx.rotate(p.facing * toolAngle);
  if (p.tool === 'axe') {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -18);
    ctx.stroke();
    ctx.fillStyle = AXES[p.axeTier].color;
    ctx.beginPath();
    ctx.arc(0, -18, 7, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(0, -12);
    ctx.closePath();
    ctx.fill();
  } else if (p.tool === 'spear') {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -22);
    ctx.stroke();
    ctx.fillStyle = SPEARS[p.ironSpear ? 1 : 0].color;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(5, -20);
    ctx.lineTo(-5, -20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Gather progress ring.
  if (p.gatherTarget && p.gatherProgress > 0) {
    ctx.strokeStyle = 'rgba(255, 212, 121, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 30, 12, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    if (pt.kind === 'ember') {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * a + 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const fl of state.floaters) {
    ctx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
}

/** Darkness + light holes: day is bright, dusk orange-dim, night deep blue. */
function drawLighting(renderer, state) {
  const { ctx, lightCanvas, lightCtx } = renderer;
  const f = state.dayFrac;
  let alpha = 0;
  if (f >= 0.6 && f < 0.7) alpha = ((f - 0.6) / 0.1) * 0.34;
  else if (f >= 0.7 && f < 0.95) alpha = 0.34 + ((f - 0.7) / 0.25) * 0.26;
  else if (f >= 0.95) alpha = 0.6 - ((f - 0.95) / 0.05) * 0.6;
  if (state.weather === 'ashrain') alpha += 0.12;
  if (state.weather === 'fog') alpha += 0.1;
  if (alpha <= 0.01) return;
  const cam = state.camera;
  lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.globalCompositeOperation = 'source-over';
  lightCtx.fillStyle = f >= 0.6 && f < 0.7 ? `rgba(24, 12, 40, ${alpha})` : `rgba(6, 10, 34, ${alpha})`;
  lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength) => {
    const sx = x - cam.x;
    const sy = y - cam.y;
    if (sx < -r || sx > VIEW_W + r || sy < -r || sy > VIEW_H + r) return;
    const g = lightCtx.createRadialGradient(sx, sy, 4, sx, sy, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(sx, sy, r, 0, Math.PI * 2);
    lightCtx.fill();
  };
  for (const cf of state.campfires) if (cf.fuel > 0) hole(cf.x, cf.y, CAMPFIRE_LIGHT, 0.95);
  hole(state.player.x, state.player.y, 150, 0.75);
  if (state.beaconLit) hole(state.lighthouse.x, state.lighthouse.y - 40, 200, 0.9);
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawWeather(ctx, state) {
  if (state.weather === 'ashrain') {
    ctx.fillStyle = 'rgba(120, 110, 100, 0.5)';
    for (let i = 0; i < 70; i += 1) {
      const seed = (i * 2654435761) % 100000;
      const x = (seed % VIEW_W + state.time * 36) % VIEW_W;
      const y = (seed * 7 % VIEW_H + state.time * 260) % VIEW_H;
      ctx.fillRect(x, y, 2, 7);
    }
  } else if (state.weather === 'fog') {
    ctx.fillStyle = 'rgba(180, 180, 190, 0.10)';
    for (let i = 0; i < 5; i += 1) {
      const y = ((i * 173 + state.time * 8) % (VIEW_H + 200)) - 100;
      ctx.fillRect(0, y, VIEW_W, 90);
    }
  }
}

function drawHUD(ctx, state, screen) {
  const p = state.player;
  // Top-left: day, time, weather, objective.
  woodPanel(ctx, 14, 12, 268, 92);
  ctx.fillStyle = '#ffd479';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`第 ${Math.min(state.day, 7)} / 7 天`, 26, 32);
  const f = state.dayFrac;
  const tod = f < 0.6 ? '☀ 白天' : f < 0.7 ? '🌇 黄昏' : f < 0.95 ? '🌙 夜晚' : '🌅 黎明';
  ctx.fillStyle = '#fff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(tod, 130, 32);
  ctx.fillStyle = '#e8dcc8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(state.weather === 'ashrain' ? '火山灰雨' : state.weather === 'fog' ? '浓雾' : '晴', 210, 32);
  ctx.fillStyle = '#c8b898';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`灯塔 ${state.lighthouse.stage}/4 · 活到第 7 天黎明`, 26, 58);
  // Time-of-day bar.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 26, 74, 244, 8, 4);
  ctx.fill();
  ctx.fillStyle = f < 0.6 ? '#ffd479' : f < 0.7 ? '#ff8c42' : '#5a6fd6';
  roundRect(ctx, 27, 75, 242 * f, 6, 3);
  ctx.fill();

  // Left: three status bars with vector icons.
  woodPanel(ctx, 14, 116, 230, 108);
  drawHeartIcon(ctx, 36, 140, 16, '#e5484d');
  bar(ctx, 52, 130, 176, 18, p.hp / p.maxHp, '#e5484d', `生命 ${Math.ceil(p.hp)}`);
  drawDrumstickIcon(ctx, 36, 168, 15, '#ffb347');
  bar(ctx, 52, 158, 176, 18, p.hunger / 100, '#f28c38', `饥饿 ${Math.ceil(p.hunger)}`);
  drawFlameIcon(ctx, 36, 196, 16, '#5aa9e6');
  bar(ctx, 52, 186, 176, 18, p.warmth / 100, '#5aa9e6', `体温 ${Math.ceil(p.warmth)}`);

  // Bottom: hotbar + backpack in one wood strip.
  const stripW = 560;
  const stripX = (VIEW_W - stripW) / 2;
  woodPanel(ctx, stripX, VIEW_H - 64, stripW, 52);
  const tools = [
    { key: '1', name: AXES[p.axeTier].name, count: null, active: p.tool === 'axe' },
    { key: '2', name: p.hasSpear ? SPEARS[p.ironSpear ? 1 : 0].name : '木矛（未造）', count: null, active: p.tool === 'spear' },
    { key: '3', name: '浆果', count: state.inv.berry, active: false },
    { key: '4', name: '烤浆果', count: state.inv.roasted, active: false },
  ];
  tools.forEach((t, i) => {
    const x = stripX + 12 + i * 86;
    ctx.fillStyle = t.active ? 'rgba(255, 157, 69, 0.35)' : 'rgba(0,0,0,0.35)';
    roundRect(ctx, x, VIEW_H - 54, 78, 32, 6);
    ctx.fill();
    ctx.strokeStyle = t.active ? '#ffd479' : '#8a6a42';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${t.key} ${t.name}`, x + 39, VIEW_H - 38);
    if (t.count !== null) {
      ctx.fillStyle = '#ffd479';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(`×${t.count}`, x + 39, VIEW_H - 24);
    }
  });
  // Backpack counts on the strip's right.
  const items = ['wood', 'stone', 'iron', 'fish'];
  ctx.textAlign = 'left';
  ctx.font = '13px system-ui, sans-serif';
  items.forEach((k, i) => {
    const x = stripX + 360 + i * 48;
    ctx.fillStyle = ITEM_COLORS[k];
    ctx.beginPath();
    ctx.arc(x + 6, VIEW_H - 38, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(`${ITEM_NAMES[k]}${state.inv[k]}`, x + 14, VIEW_H - 38);
  });

  // Messages under the top panel.
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  state.messages.forEach((m, i) => {
    ctx.globalAlpha = Math.min(1, m.life);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(m.text, 26, 246 + i * 22);
  });
  ctx.globalAlpha = 1;

  // Interaction hint.
  const hint = interactionHint(state);
  if (hint && screen === SCREEN_PLAY) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(hint, VIEW_W / 2, VIEW_H - 84);
  }
}

function interactionHint(state) {
  const p = state.player;
  const lh = state.lighthouse;
  if (Math.hypot(lh.x - p.x, lh.y - p.y) < 130) {
    return lh.stage >= LIGHTHOUSE_STAGES.length ? '灯塔已点亮，活到黎明' : `按 E 修理灯塔（${lh.stage}/4）`;
  }
  for (const f of state.campfires) {
    if (Math.hypot(f.x - p.x, f.y - p.y) < 110) return f.fuel <= 0 ? '按 E 添柴（2 木材）点火' : '按 E 添柴（2 木材）';
  }
  const pond = state.pond;
  const dx = Math.max(Math.abs(p.x - pond.x) - pond.rx, 0);
  const dy = Math.max(Math.abs(p.y - pond.y) - pond.ry, 0);
  if (Math.hypot(dx, dy) < 46) return '按 E 钓鱼';
  return null;
}

function drawCraftPanel(ctx, state) {
  const x = VIEW_W - 354;
  const y = 116;
  const rowH = 46;
  const h = 34 + RECIPES.length * rowH;
  woodPanel(ctx, x, y, 340, h);
  ctx.fillStyle = '#ffd479';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('合成 / 建造（C 关闭）', x + 14, y + 22);
  RECIPES.forEach((r, i) => {
    const ry = y + 34 + i * rowH;
    const unlocked = recipeUnlocked(state, r);
    const afford = canAfford(state, r.cost);
    ctx.fillStyle = unlocked ? (afford ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.3)') : 'rgba(0,0,0,0.5)';
    roundRect(ctx, x + 8, ry, 324, 40, 6);
    ctx.fill();
    ctx.fillStyle = unlocked ? '#fff' : '#888';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${r.icon} ${r.name}`, x + 16, ry + 16);
    const costText = Object.entries(r.cost).map(([k, v]) => `${ITEM_NAMES[k]}${v}`).join(' ');
    const missing = missingFor(state, r.cost);
    ctx.fillStyle = Object.keys(missing).length > 0 ? '#ff6b6b' : '#c8f0c8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(unlocked ? costText : '（先造出前置工具）', x + 16, ry + 33);
    ctx.fillStyle = '#c8b898';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(r.desc, x + 168, ry + 16);
  });
}

function centerOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(8, 6, 14, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = accent;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 60);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, VIEW_H / 2 + i * 34));
}

/** Paint one frame: world, light, weather, HUD, screens. */
export function draw(renderer, state, screen, best) {
  const { ctx } = renderer;
  const cam = state.camera;
  const shakeX = state.shake > 0 ? (Math.sin(state.time * 61) * state.shake) : 0;
  const shakeY = state.shake > 0 ? (Math.cos(state.time * 53) * state.shake) : 0;
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(-cam.x + shakeX, -cam.y + shakeY);

  // Ground: ash-brown earth with grass patches and texture dots.
  ctx.fillStyle = '#33261a';
  ctx.fillRect(cam.x - 20, cam.y - 20, VIEW_W + 40, VIEW_H + 40);
  ctx.fillStyle = '#3d2f1e';
  for (let i = 0; i < 26; i += 1) {
    const gx = ((i * 397) % WORLD_W);
    const gy = ((i * 211) % WORLD_H);
    ctx.beginPath();
    ctx.ellipse(gx, gy, 120 + (i % 5) * 22, 70 + (i % 3) * 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const d of state.groundDots) {
    ctx.fillStyle = d.shade < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,220,160,0.06)';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wildflowers and grass tufts: the island is ash-covered, not dead.
  for (const fl of state.flowers) {
    ctx.strokeStyle = '#4c7a3e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fl.x, fl.y);
    ctx.lineTo(fl.x, fl.y - 7);
    ctx.stroke();
    ctx.fillStyle = fl.color;
    ctx.beginPath();
    ctx.arc(fl.x, fl.y - 9, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Island edge: darker sand ring.
  ctx.strokeStyle = '#241a10';
  ctx.lineWidth = 26;
  ctx.strokeRect(8, 8, WORLD_W - 16, WORLD_H - 16);

  // Pond.
  ctx.fillStyle = '#1d4e6b';
  ctx.beginPath();
  ctx.ellipse(state.pond.x, state.pond.y, state.pond.rx, state.pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const rr = ((state.time * 14 + i * 40) % 90) / 90;
    ctx.beginPath();
    ctx.ellipse(state.pond.x, state.pond.y, state.pond.rx * rr, state.pond.ry * rr, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.35 * (1 - rr);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  for (const t of state.trees) if (t.alive) drawTree(ctx, t, state.time);
  for (const r of state.rocks) if (r.alive) drawRock(ctx, r);
  for (const n of state.irons) if (n.alive) drawIron(ctx, n);
  for (const b of state.bushes) if (b.alive) drawBush(ctx, b);
  for (const w of state.walls) {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(w.x - 20, w.y - 16, 40, 32);
    ctx.strokeStyle = '#5d3a1e';
    ctx.lineWidth = 2;
    ctx.strokeRect(w.x - 20, w.y - 16, 40, 32);
    ctx.beginPath();
    ctx.moveTo(w.x - 20, w.y);
    ctx.lineTo(w.x + 20, w.y);
    ctx.stroke();
  }
  for (const t of state.traps) {
    if (!t.armed) continue;
    ctx.fillStyle = '#c8d2dc';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(t.x + i * 12 - 5, t.y + 8);
      ctx.lineTo(t.x + i * 12, t.y - 10);
      ctx.lineTo(t.x + i * 12 + 5, t.y + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
  for (const f of state.campfires) drawCampfire(ctx, f, state.time);
  drawLighthouse(ctx, state.lighthouse, state.time, state.beaconLit);
  for (const b of state.beasts) drawBeast(ctx, b, state.time);
  for (const b of state.bats) drawBat(ctx, b, state.time);
  drawPlayer(ctx, state, state.time);
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  ctx.restore();

  drawLighting(renderer, state);
  drawWeather(ctx, state);

  if (state.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200, 20, 20, ${state.hurtFlash * 0.5})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  if (screen !== SCREEN_TITLE) drawHUD(ctx, state, screen);
  if (state.craftOpen && screen === SCREEN_PLAY) drawCraftPanel(ctx, state);

  if (screen === SCREEN_TITLE) {
    ctx.fillStyle = 'rgba(8, 6, 14, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffd479';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('烬岛求生', VIEW_W / 2, 210);
    ctx.fillStyle = '#ff9d45';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('EMBER ISLE', VIEW_W / 2, 252);
    ctx.fillStyle = '#fff';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('流落火山小岛的守灯人：7 天里修好灯塔，活到救援船到来', VIEW_W / 2, 300);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#e8dcc8';
    ctx.fillText('WASD 移动 · 鼠标点击采集/攻击 · 1-4 切换工具 · E 互动（添柴/修塔/钓鱼）', VIEW_W / 2, 352);
    ctx.fillText('C 合成建造 · P 暂停 · 白天采集，夜晚影兽出没，只有篝火的光圈安全', VIEW_W / 2, 380);
    ctx.fillStyle = '#ffd479';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('按 空格 或 点击 开始', VIEW_W / 2, 440);
    if (best > 0) {
      ctx.fillStyle = '#c8b898';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`最佳纪录：活到第 ${best} 天`, VIEW_W / 2, 480);
    }
  } else if (screen === SCREEN_PAUSED) {
    centerOverlay(ctx, '已暂停', ['按 P 或 Esc 继续', 'C 打开合成面板'], '#ffd479');
  } else if (screen === SCREEN_OVER) {
    centerOverlay(ctx, '你倒在了烬岛上', [
      state.overReason,
      `活到了第 ${state.day} 天 · 采集 ${state.stats.gathered} · 合成 ${state.stats.crafted} · 击杀 ${state.stats.kills}`,
      '按 空格 重新开始',
    ], '#e5484d');
  } else if (screen === SCREEN_WIN) {
    centerOverlay(ctx, '救援船来了！', [
      state.winReason || '灯塔的光引来了救援船',
      `活到了第 ${state.day} 天 · 采集 ${state.stats.gathered} · 合成 ${state.stats.crafted} · 击杀 ${state.stats.kills}`,
      '按 空格 再玩一次',
    ], '#ffd479');
  }
}
