// Harbor Cup — keyboard + mouse input with a 6-tick action buffer.
// A press is remembered for BUFFER_TICKS ticks so an action fired a few
// frames early still lands on the first tick it can execute; movement is
// read live every tick. Mouse clicks pass or shoot toward the cursor.
import { BUFFER_TICKS } from './config.js';

const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput(canvas) {
  const held = new Set();
  const buffer = []; // { action, ticksLeft }
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  let switchPressed = false;
  let tacticsPressed = false;
  let pausePressed = false;
  let restartPressed = false;

  function queue(action) {
    // Refresh an already-queued action instead of stacking duplicates.
    const existing = buffer.find((b) => b.action === action);
    if (existing) existing.ticksLeft = BUFFER_TICKS;
    else buffer.push({ action, ticksLeft: BUFFER_TICKS });
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    const move = MOVE_KEYS[event.code];
    if (move) {
      held.add(move);
      event.preventDefault();
      return;
    }
    switch (event.code) {
      case 'Space':
      case 'KeyJ':
        queue('shoot');
        event.preventDefault();
        break;
      case 'KeyK':
      case 'KeyX':
        queue('pass');
        break;
      case 'KeyL':
        queue('tackle');
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        held.add('sprint');
        break;
      case 'Tab':
        switchPressed = true;
        event.preventDefault();
        break;
      case 'KeyT':
        tacticsPressed = true;
        break;
      case 'KeyP':
      case 'Escape':
        pausePressed = true;
        break;
      case 'KeyR':
        restartPressed = true;
        break;
      default:
        break;
    }
  }

  function onKeyUp(event) {
    const move = MOVE_KEYS[event.code];
    if (move) held.delete(move);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.delete('sprint');
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
    // A click is a pass toward the cursor; a click inside the attacking
    // third is a shot at goal. Both go through the same 6-tick buffer.
    queue(mouse.x > 900 ? 'shoot' : 'pass');
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    held,
    mouse,
    // Take the oldest buffered action that is still alive, if any.
    takeAction() {
      for (let i = buffer.length - 1; i >= 0; i -= 1) {
        buffer[i].ticksLeft -= 1;
        if (buffer[i].ticksLeft < 0) buffer.splice(i, 1);
      }
      if (buffer.length === 0) return null;
      return buffer.shift().action;
    },
    // One-shot UI keys, consumed by the caller each tick.
    consumeSwitch() { const v = switchPressed; switchPressed = false; return v; },
    consumeTactics() { const v = tacticsPressed; tacticsPressed = false; return v; },
    consumePause() { const v = pausePressed; pausePressed = false; return v; },
    consumeRestart() { const v = restartPressed; restartPressed = false; return v; },
    consumeClick() { const v = mouse.clicked; mouse.clicked = false; return v; },
    // Test hook: inject an action straight into the buffer.
    inject(action) { queue(action); },
    // Test hook: set a held movement key without a real keyboard.
    setHeld(dir, on) { if (on) held.add(dir); else held.delete(dir); },
  };
}
