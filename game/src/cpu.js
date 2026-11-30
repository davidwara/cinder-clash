// A pocket-sized opponent for the solo mode. It is not trying to be clever: close the gap,
// swing when you are in range, hold block when something long is winding up, occasionally
// hop in, and spend meter the moment it has a full 50. Enough to make VS CPU a real fight.

import { emptyPad } from './input.js';
import { phaseOf } from './moves.js';
import { METER_COST } from './config.js';

export function createCpu() {
  return {
    think: 0,
    mode: 'approach',
    holdBlock: 0,
    attacks: 0,
  };
}

export function cpuInput(world, cpu) {
  const pad = emptyPad();
  const me = world.p2;
  const opp = world.p1;
  if (!me || !opp || world.phase !== 'fight' || me.state === 'ko' || me.hitstop > 0) return pad;

  const dist = Math.abs(opp.x - me.x);
  const toward = opp.x > me.x ? 1 : -1;
  const away = -toward;
  const rng = world.rng;

  // Defend first: a long move winding up nearby is worth eating the block button for.
  if (opp.state === 'attack' && dist < 150 && phaseOf(opp.move, opp.frame) === 'startup') {
    if (rng() < (opp.move.id === 'heavy' || opp.move.id === 'special' ? 0.75 : 0.4)) {
      pad.block = true;
      pad.down = true;
      return pad;
    }
  }

  if (cpu.holdBlock > 0) {
    cpu.holdBlock -= 1;
    pad.block = true;
    pad.down = true;
    return pad;
  }

  cpu.think -= 1;
  if (cpu.think <= 0) {
    cpu.think = 10 + Math.floor(rng() * 14);
    const roll = rng();
    if (dist > 230) cpu.mode = roll < 0.25 ? 'dash' : 'approach';
    else if (dist > 120) cpu.mode = roll < 0.5 ? 'approach' : roll < 0.68 ? 'hop' : 'wait';
    else cpu.mode = roll < 0.62 ? 'attack' : roll < 0.8 ? 'block' : 'retreat';
  }

  // A full meter is a decision the CPU is happy to make.
  if (me.meter >= METER_COST && dist < 190 && dist > 70 && rng() < 0.06) {
    pad.special = true;
    return pad;
  }

  switch (cpu.mode) {
    case 'approach':
      if (toward > 0) pad.right = true;
      else pad.left = true;
      break;
    case 'dash':
      if (toward > 0) pad.dashRight = true;
      else pad.dashLeft = true;
      cpu.mode = 'approach';
      break;
    case 'retreat':
      if (away > 0) pad.right = true;
      else pad.left = true;
      break;
    case 'block':
      pad.block = true;
      pad.down = true;
      cpu.holdBlock = 12;
      break;
    case 'hop':
      pad.jump = true;
      if (toward > 0) pad.right = true;
      else pad.left = true;
      cpu.mode = 'approach';
      break;
    case 'attack': {
      if (dist > 118) {
        if (toward > 0) pad.right = true;
        else pad.left = true;
        break;
      }
      const roll = rng();
      if (roll < 0.55) pad.jab = true;
      else if (roll < 0.8) pad.heavy = true;
      else pad.sweep = true;
      cpu.attacks += 1;
      cpu.mode = 'wait';
      cpu.think = 14;
      break;
    }
    default:
      break;
  }

  // Never stand in a corner doing nothing.
  if (me.x < 260) pad.right = true;
  if (me.x > 1020) pad.left = true;
  return pad;
}
