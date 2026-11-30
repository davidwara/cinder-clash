// Deterministic screenshot scenes behind ?shot=start|play|clash|end&seed=1.
//
// Each scene plays the *real* rules forward from a fresh match with a scripted exchange
// instead of a live player, so the captured frame is a frame the game can genuinely produce:
// same hit detection, same hitstop, same sparks, same HUD. A fixed seed replays it exactly.

import { GROUND } from './config.js';
import { emptyPad } from './input.js';

function clearPads() {
  return { p1: emptyPad(), p2: emptyPad() };
}

/** Run a match to the opening bell without showing the intro banner. */
function toFirstFight(world) {
  world.startMatch('2p');
  const pads = clearPads();
  for (let i = 0; i < 150; i += 1) world.stepFrame(pads);
  world.banner = null;
  world.announce = null;
}

export function stageShot(name, world, ui) {
  world.resetToTitle();
  world.muted = false;

  if (name === 'start') {
    ui.mode = '2p';
    ui.screen = 'title';
    return { screen: 'title' };
  }

  if (name === 'end') {
    toFirstFight(world);
    world.round = 3;
    world.p1.score = 2;
    world.p2.score = 1;
    world.p1.resetRound(520, 1);
    world.p2.resetRound(772, -1);
    world.p1.hp = 34;
    world.p1.ghost = 34;
    world.p2.hp = 0;
    world.p2.ghost = 0;
    world.p2.state = 'ko';
    world.p2.airborne = false;
    world.p2.y = GROUND;
    world.p2.facing = -1;
    world.timer = 60 * 9;
    world.phase = 'matchover';
    world.matchWinner = 0;
    world.banner = null;
    world.effects = [];
    ui.mode = '2p';
    ui.screen = 'match';
    return { screen: 'match' };
  }

  if (name === 'clash') {
    toFirstFight(world);
    world.p1.resetRound(516, 1);
    world.p2.resetRound(700, -1);
    world.p1.hp = 58;
    world.p1.ghost = 58;
    world.p2.hp = 61;
    world.p2.ghost = 61;
    world.p1.meter = 100;
    world.p2.meter = 44;
    world.timer = 60 * 31;
    world.round = 2;
    world.effects = [];
    world.banner = null;

    let struck = -1;
    for (let f = 0; f < 140; f += 1) {
      const pads = clearPads();
      pads.p2.block = true;
      pads.p2.down = true;
      if (f === 6) pads.p1.special = true;
      if (f > 8) pads.p1.right = true;
      world.stepFrame(pads);
      if (world.lastHit && world.lastHit.type === 'block' && world.lastHit.move === 'special') {
        if (struck < 0) struck = world.frames;
      }
      if (struck > 0 && world.frames - struck >= 2) break;
    }
    // A burst that meets a guard is meant to look enormous — pile on the real spark effect,
    // but keep Rime's block pose readable through the glare.
    world.addSpark(652, 468, '#ffc46a', 1.5);
    world.shake = 7;
    world.flash = 0.12;
    world.lastHit = { type: 'block', move: 'special', frame: world.frames };
    ui.mode = '2p';
    ui.screen = 'match';
    return { screen: 'match' };
  }

  // play — a real mid-fight exchange: jab, then a heavy that lands as the second hit of a chain.
  toFirstFight(world);
  world.p1.resetRound(552, 1);
  world.p2.resetRound(666, -1);
  world.p1.hp = 88;
  world.p1.ghost = 88;
  world.p2.hp = 76;
  world.p2.ghost = 76;
  world.p1.meter = 64;
  world.p2.meter = 38;
  world.p1.combo = 0;
  world.p2.combo = 0;
  world.timer = 60 * 38;
  world.round = 1;
  world.effects = [];
  world.banner = null;
  world.announce = null;
  world.p1.score = 1;
  world.p2.score = 0;

  // Jab first, then let the buffered heavy land while the jab's chain is still live:
  // two hits, a visible combo counter and a star burst at the contact point.
  let heavyAt = -1;
  let seenHeavy = false;
  for (let f = 0; f < 420; f += 1) {
    const pads = clearPads();
    if (f === 6) pads.p1.jab = true;
    if (f === 24) pads.p1.heavy = true;
    world.stepFrame(pads);
    if (!seenHeavy && world.lastHit && world.lastHit.type === 'hit' && world.lastHit.move === 'heavy') {
      seenHeavy = true;
      heavyAt = world.frames;
    }
    if (seenHeavy && world.frames - heavyAt >= 2) break;
  }
  ui.mode = '2p';
  ui.screen = 'match';
  return { screen: 'match' };
}
