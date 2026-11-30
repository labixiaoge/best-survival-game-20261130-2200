// Keyboard + mouse, read once per frame. Actions are edge-triggered
// (takeActions drains them) so a single click never crafts twice.
import { VIEW_H, VIEW_W } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_INTERACT = 4;
export const ACTION_CRAFT = 8;

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0, moveY: 0,
    mouseX: VIEW_W / 2, mouseY: VIEW_H / 2,
    mouseWorldX: 0, mouseWorldY: 0,
    use: false, usePressed: false,
    interactPressed: false,
    slot: null,
    craftId: null,
    clicked: false, clickX: 0, clickY: 0,
    actions: 0,
  };
  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space' || e.code === 'Enter') state.actions |= ACTION_CONFIRM;
    if (e.code === 'KeyP' || e.code === 'Escape') state.actions |= ACTION_PAUSE;
    if (e.code === 'KeyE') state.interactPressed = true;
    if (e.code === 'KeyC') state.actions |= ACTION_CRAFT;
    if (e.code === 'Digit1') state.slot = '1';
    if (e.code === 'Digit2') state.slot = '2';
    if (e.code === 'Digit3') state.slot = '3';
    if (e.code === 'Digit4') state.slot = '4';
    if (e.code === 'Space') state.usePressed = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  const toLocal = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
    };
  };
  canvas.addEventListener('mousemove', (e) => {
    const p = toLocal(e);
    state.mouseX = p.x;
    state.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLocal(e);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.use = true;
    state.usePressed = true;
    state.clicked = true;
    state.clickX = p.x;
    state.clickY = p.y;
  });
  window.addEventListener('mouseup', () => { state.use = false; });
  window.addEventListener('blur', () => { keys.clear(); state.use = false; });

  function read() {
    let mx = 0;
    let my = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    state.moveX = mx;
    state.moveY = my;
    if (keys.has('Space')) state.use = true;
    return state;
  }

  function takeActions() {
    const a = state.actions;
    state.actions = 0;
    return a;
  }

  return { state, read, takeActions };
}
