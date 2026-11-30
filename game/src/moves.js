// The move table. Every fighter uses the same five inputs, but the numbers differ per
// fighter — that gap in reach, startup and recovery is the whole mind game. Cinder's heavy
// slash reaches most of the ring and hits like a falling wall; Rime's jab is out before your
// eye has moved, but it barely scrapes.
//
// A move's frame count runs: startup -> active (the only frames that can hit) -> recovery.

import { FIGHTERS } from './config.js';

export const MOVE_IDS = ['jab', 'heavy', 'sweep', 'air', 'special'];

const BASE = {
  jab: {
    id: 'jab',
    label: 'JAB',
    startup: 6,
    active: 3,
    recovery: 10,
    damage: 5,
    range: 62,
    hitstop: 4,
    hitstun: 13,
    knockback: 2.6,
    meterGain: 9,
    aim: 'mid',
    sound: 'jab',
  },
  heavy: {
    id: 'heavy',
    label: 'HEAVY SLASH',
    startup: 14,
    active: 4,
    recovery: 24,
    damage: 14,
    range: 106,
    hitstop: 7,
    hitstun: 21,
    knockback: 7.5,
    meterGain: 15,
    aim: 'mid',
    heavy: true,
    sound: 'heavy',
  },
  sweep: {
    id: 'sweep',
    label: 'SWEEP',
    startup: 11,
    active: 4,
    recovery: 28,
    damage: 8,
    range: 80,
    hitstop: 6,
    hitstun: 26,
    knockback: 5.4,
    meterGain: 12,
    aim: 'low',
    knockdown: true,
    sound: 'heavy',
  },
  air: {
    id: 'air',
    label: 'AIR SLASH',
    startup: 4,
    active: 8,
    recovery: 9,
    damage: 11,
    range: 78,
    hitstop: 6,
    hitstun: 17,
    knockback: 5.6,
    meterGain: 12,
    aim: 'air',
    air: true,
    sound: 'heavy',
  },
  special: {
    id: 'special',
    label: 'BURST',
    startup: 9,
    active: 10,
    recovery: 30,
    damage: 20,
    range: 162,
    hitstop: 10,
    hitstun: 30,
    knockback: 15,
    meterGain: 0,
    meterCost: 50,
    aim: 'mid',
    special: true,
    wallSplat: true,
    lunge: 7.5,
    sound: 'special',
  },
};

/** Per-fighter overrides, applied on top of the shared table. */
const TWEAKS = {
  cinder: {
    jab: { startup: 7, range: 66, damage: 6, recovery: 11 },
    heavy: { startup: 15, range: 112, damage: 16, recovery: 25, meterGain: 16 },
    sweep: { startup: 12, range: 86, damage: 9 },
    air: { startup: 5, range: 82 },
    special: { startup: 10, range: 168, damage: 24, lunge: 6.2 },
  },
  rime: {
    jab: { startup: 5, range: 56, recovery: 8, damage: 4 },
    heavy: { startup: 12, range: 94, recovery: 21, damage: 12 },
    sweep: { startup: 9, range: 74, recovery: 24, damage: 7 },
    air: { startup: 3, range: 72 },
    special: { startup: 8, range: 180, damage: 17, lunge: 11.4 },
  },
};

function build(fighterKey) {
  const cfg = FIGHTERS[fighterKey];
  const tweaks = TWEAKS[fighterKey] ?? {};
  const table = {};
  for (const id of MOVE_IDS) {
    const base = BASE[id];
    const tuned = { ...base, ...(tweaks[id] ?? {}) };
    // Reach is authored against the small body; the drawn body is scaled up, so the
    // hitbox has to grow with it or the blade would out-reach its own hitbox.
    tuned.range = Math.round(tuned.range * cfg.reach * cfg.art);
    tuned.damage = tuned.damage * cfg.power;
    tuned.total = tuned.startup + tuned.active + tuned.recovery;
    table[id] = tuned;
  }
  return table;
}

const TABLES = {
  cinder: build('cinder'),
  rime: build('rime'),
};

export function getMove(fighterKey, id) {
  return TABLES[fighterKey]?.[id] ?? TABLES.cinder.jab;
}

/** 'startup', 'active', 'recovery' or 'done' for a frame inside a move. */
export function phaseOf(move, frame) {
  if (!move) return 'done';
  if (frame < move.startup) return 'startup';
  if (frame < move.startup + move.active) return 'active';
  if (frame < move.total) return 'recovery';
  return 'done';
}

/** How far along the move is, 0..1, for drawing the slash arc. */
export function moveProgress(move, frame) {
  if (!move) return 0;
  return Math.max(0, Math.min(1, frame / move.total));
}
