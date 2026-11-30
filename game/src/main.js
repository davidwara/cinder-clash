// CINDER CLASH — boot, fixed-step game loop and the screens around the fight.
//
// Two players share one keyboard, or one player takes Cinder against the CPU. The loop runs
// at a fixed 60 Hz step regardless of display refresh, so move startup frames mean the same
// thing on every machine. ?shot=... hands the frame to shots.js instead of the live loop.

import { WIDTH, HEIGHT, STEP } from './config.js';
import { createInput, GLOBAL_CONFIRM, GLOBAL_MUTE, GLOBAL_PAUSE, GLOBAL_RESTART } from './input.js';
import { World } from './world.js';
import { createCpu, cpuInput } from './cpu.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import {
  MUTE_BUTTON,
  TITLE_BUTTONS,
  drawAnnounce,
  drawBanner,
  drawEffects,
  drawFighter,
  drawHUD,
  drawMatchEnd,
  drawPause,
  drawMuteButton,
  drawScreenFlash,
  drawStage,
  drawTitle,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WIDTH;
canvas.height = HEIGHT;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 1;
const world = new World(seed);
const audio = createAudio();
world.audio = audio;
const input = createInput(canvas);
const cpu = createCpu();

// Handy for debugging a staged frame; harmless in play.
window.__world = world;

const ui = { screen: 'title', mode: '2p', paused: false };
const status = document.getElementById('status');

function announceToScreenReader(text) {
  if (status && status.textContent !== text) status.textContent = text;
}

function inside(point, rect) {
  return (
    point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h
  );
}

function startMatch() {
  ui.screen = 'match';
  ui.paused = false;
  world.startMatch(ui.mode === 'cpu' ? 'cpu' : '2p');
  announceToScreenReader(`Round 1. ${world.p1.cfg.name} versus ${world.p2.cfg.name}.`);
}

function toTitle() {
  ui.screen = 'title';
  ui.paused = false;
  world.resetToTitle();
}

function drawFrame(time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  if (ui.screen === 'title') {
    drawTitle(ctx, world, ui, time);
    drawMuteButton(ctx, world.muted);
    return;
  }

  // Camera shake: deterministic, and it never moves the HUD off the plate.
  const shakeX = Math.sin(world.frames * 1.9) * world.shake * 0.9;
  const shakeY = Math.cos(world.frames * 2.3) * world.shake * 0.6;

  ctx.save();
  if (world.phase !== 'matchover') ctx.translate(shakeX, shakeY);

  drawStage(ctx, world.time);

  if (world.phase === 'matchover') {
    drawMatchEnd(ctx, world, time);
    ctx.restore();
    drawMuteButton(ctx, world.muted);
    return;
  }

  drawFighter(ctx, world.p1, world.time);
  drawFighter(ctx, world.p2, world.time);
  drawEffects(ctx, world);
  ctx.restore();

  drawHUD(ctx, world);
  drawBanner(ctx, world);
  drawAnnounce(ctx, world);
  drawScreenFlash(ctx, world);
  drawMuteButton(ctx, world.muted);

  if (ui.paused) drawPause(ctx, world);
}

// ---------------------------------------------------------------- live loop

let lastNow = 0;
let accumulator = 0;

function update() {
  const frame = input.poll();
  world.muted = audio.muted;

  if (frame.globals !== 0 || frame.click) audio.unlock();
  if (frame.globals & GLOBAL_MUTE) {
    audio.toggleMute();
    world.muted = audio.muted;
  }

  // The mute control sits on every screen, so it is checked before any click that would
  // start, restart or dismiss something.
  if (frame.click && inside(frame.click, MUTE_BUTTON)) {
    audio.toggleMute();
    world.muted = audio.muted;
    return;
  }

  if (ui.screen === 'title') {
    if (frame.click) {
      if (inside(frame.click, TITLE_BUTTONS.cpu)) {
        ui.mode = 'cpu';
        startMatch();
      } else if (inside(frame.click, TITLE_BUTTONS.pvp)) {
        ui.mode = '2p';
        startMatch();
      } else {
        startMatch();
      }
      return;
    }
    if (frame.globals & GLOBAL_CONFIRM) {
      startMatch();
      return;
    }
    world.time += STEP;
    return;
  }

  if (ui.paused) {
    if (frame.globals & GLOBAL_PAUSE) ui.paused = false;
    return;
  }

  if (frame.globals & GLOBAL_PAUSE) {
    if (world.phase === 'matchover') {
      toTitle();
    } else {
      ui.paused = true;
    }
    return;
  }

  if (frame.globals & GLOBAL_RESTART) {
    startMatch();
    return;
  }

  if (world.phase === 'matchover') {
    if (frame.globals & GLOBAL_CONFIRM || frame.click) {
      startMatch();
    }
    return;
  }

  const p2 = ui.mode === 'cpu' ? cpuInput(world, cpu) : frame.p2;
  world.stepFrame({ p1: frame.p1, p2 });

  if (world.phase === 'fight' && Math.ceil(world.timer / 60) === 10 && world.round <= 2) {
    announceToScreenReader('Ten seconds remaining.');
  }
}

function loop(now) {
  if (!lastNow) lastNow = now;
  const delta = Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  accumulator += delta;
  let guard = 0;
  while (accumulator >= STEP && guard < 8) {
    update();
    accumulator -= STEP;
    guard += 1;
  }
  drawFrame(now / 1000);
  requestAnimationFrame(loop);
}

// Title-screen mode shortcuts: 1 picks two players, 2 picks the CPU.
window.addEventListener('keydown', (event) => {
  if (event.code === 'Digit1') ui.mode = '2p';
  else if (event.code === 'Digit2') ui.mode = 'cpu';
});

const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, world, ui);
  ui.screen = staged.screen;
  const shotTime = 1.35;
  drawFrame(shotTime);
  requestAnimationFrame(() => {
    drawFrame(shotTime);
    requestAnimationFrame(() => {
      drawFrame(shotTime);
      window.__shotReady = true;
    });
  });
} else {
  requestAnimationFrame(loop);
}
