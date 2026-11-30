// Keyboard and pointer input for both fighters at once. Held directions are sampled every
// frame; attack presses are one-shot events that survive until the next poll, so a quick tap
// between two frames is never lost. Double-tapping a direction arms a dash for that poll.
//
// P1  A/D move  W jump  S block  F jab  G heavy  H sweep  T special
// P2  left/right move  up jump  down block  , jab  . heavy  / sweep  M or RightShift special
// Global: P pause, R restart, U mute, Enter/Space confirm, mouse click.

export const GLOBAL_PAUSE = 1;
export const GLOBAL_RESTART = 2;
export const GLOBAL_MUTE = 4;
export const GLOBAL_CONFIRM = 8;

const DOUBLE_TAP_MS = 285;

const P1_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  up: ['KeyW'],
  down: ['KeyS'],
  jab: ['KeyF'],
  heavy: ['KeyG'],
  sweep: ['KeyH'],
  special: ['KeyT'],
};
const P2_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  jab: ['Comma'],
  heavy: ['Period'],
  sweep: ['Slash'],
  special: ['KeyM', 'ShiftRight'],
};

const GLOBAL_KEYS = {
  pause: ['KeyP', 'Escape'],
  restart: ['KeyR'],
  mute: ['KeyU'],
  confirm: ['Enter', 'Space'],
};

function mapOf(table) {
  const map = new Map();
  for (const action of Object.keys(table)) {
    for (const code of table[action]) map.set(code, action);
  }
  return map;
}

const P1_MAP = mapOf(P1_KEYS);
const P2_MAP = mapOf(P2_KEYS);
const GLOBAL_MAP = mapOf(GLOBAL_KEYS);

/** A pad with every field false; a move press is a one-frame pulse. */
export function emptyPad() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    block: false,
    jump: false,
    jab: false,
    heavy: false,
    sweep: false,
    special: false,
    dashLeft: false,
    dashRight: false,
  };
}

export function createInput(canvas) {
  const held = new Set();
  const fresh = new Set();
  let globals = 0;
  let click = null;
  const lastTap = {
    p1: { left: 0, right: 0 },
    p2: { left: 0, right: 0 },
  };
  const pendingDash = {
    p1: { left: false, right: false },
    p2: { left: false, right: false },
  };

  function press(player, action, now) {
    if (action === 'left' || action === 'right') {
      const taps = lastTap[player];
      if (now - taps[action] < DOUBLE_TAP_MS) {
        pendingDash[player][action] = true;
        taps[action] = 0;
      } else {
        taps[action] = now;
      }
    }
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    const globalAction = GLOBAL_MAP.get(code);
    if (globalAction) {
      if (!event.repeat) {
        if (globalAction === 'pause') globals |= GLOBAL_PAUSE;
        else if (globalAction === 'restart') globals |= GLOBAL_RESTART;
        else if (globalAction === 'mute') globals |= GLOBAL_MUTE;
        else globals |= GLOBAL_CONFIRM;
        held.add(code);
      }
      event.preventDefault();
      return;
    }
    if (P1_MAP.has(code) || P2_MAP.has(code)) {
      const now = performance.now();
      if (!event.repeat) {
        fresh.add(code);
        if (P1_MAP.has(code)) press('p1', P1_MAP.get(code), now);
        else press('p2', P2_MAP.get(code), now);
      }
      held.add(code);
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (P1_MAP.has(event.code) || P2_MAP.has(event.code) || GLOBAL_MAP.has(event.code)) event.preventDefault();
  });

  // A tab switch swallows keyups: let go of everything rather than walk into a wall forever.
  window.addEventListener('blur', () => {
    held.clear();
    fresh.clear();
  });

  canvas.addEventListener('pointerdown', (event) => {
    globals |= GLOBAL_CONFIRM;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    click = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  });

  function readPad(map, player) {
    const pad = emptyPad();
    for (const [code, action] of map) {
      if (!held.has(code)) continue;
      if (action === 'down') pad.block = true;
      pad[action] = true;
    }
    for (const code of fresh) {
      if (!map.has(code)) continue;
      const action = map.get(code);
      if (action === 'up') pad.jump = true;
      else if (action !== 'left' && action !== 'right' && action !== 'down') pad[action] = true;
    }
    pad.dashLeft = pendingDash[player].left;
    pad.dashRight = pendingDash[player].right;
    pendingDash[player].left = false;
    pendingDash[player].right = false;
    return pad;
  }

  return {
    /** One frame's worth of input, then the one-shot events are cleared. */
    poll() {
      const result = {
        p1: readPad(P1_MAP, 'p1'),
        p2: readPad(P2_MAP, 'p2'),
        globals,
        click,
      };
      fresh.clear();
      globals = 0;
      click = null;
      return result;
    },
  };
}
