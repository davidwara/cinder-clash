// All drawing. The stage is painted procedurally (sky, sun, mountains, stone ring, braziers,
// drifting embers), the two fighters are vector figures built from limbs and plates, and the
// HUD sits above everything. Nothing here depends on network assets: it is canvas paths only.
//
// Silhouette rules: Cinder is wide, horned and carries a crescent blade; Rime is narrow,
// scarfed, hooded and carries twin short blades. Colour rules: Cinder is ember orange on
// burnt plate, Rime ice cyan on navy. Both stay dark enough to pop against the stage.

import { WIDTH, HEIGHT, GROUND, RING_LEFT, RING_RIGHT, ROUND_FRAMES, CONTROLS, MAX_METER } from './config.js';
import { phaseOf } from './moves.js';

const DISPLAY = '"Arial Black", "Impact", "Segoe UI Black", system-ui, sans-serif';
const UI = '"Segoe UI", "Trebuchet MS", system-ui, sans-serif';

export const TITLE_BUTTONS = {
  pvp: { x: 388, y: 606, w: 232, h: 54 },
  cpu: { x: 660, y: 606, w: 232, h: 54 },
};

/** The on-screen audio toggle, bottom-right, clear of the HUD and the footer keys. */
export const MUTE_BUTTON = { x: 1198, y: 646, w: 54, h: 40 };

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function label(ctx, str, x, y, size, color, weight = 700, align = 'left', font = UI) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function glowLabel(ctx, str, x, y, size, color, glowColor, weight = 800, align = 'center') {
  ctx.save();
  ctx.font = `${weight} ${size}px ${DISPLAY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 24;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

// ---------------------------------------------------------------- stage

export function drawStage(ctx, time) {
  // Sky: violet dusk at the top, a burnt band at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, 600);
  sky.addColorStop(0, '#160f27');
  sky.addColorStop(0.35, '#31203f');
  sky.addColorStop(0.62, '#6b2c3f');
  sky.addColorStop(0.82, '#b6503c');
  sky.addColorStop(1, '#e28348');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // A few far stars that survive the sunset.
  for (let i = 0; i < 46; i += 1) {
    const x = (i * 197.3) % WIDTH;
    const y = 20 + ((i * 71.7) % 260);
    const tw = 0.35 + 0.3 * Math.sin(time * 1.6 + i);
    ctx.fillStyle = `rgba(255, 225, 200, ${0.16 + tw * 0.2})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Sun, low and hazy.
  const sunX = 640;
  const sunY = 470;
  const halo = ctx.createRadialGradient(sunX, sunY, 20, sunX, sunY, 240);
  halo.addColorStop(0, 'rgba(255, 190, 120, 0.55)');
  halo.addColorStop(0.45, 'rgba(255, 130, 80, 0.16)');
  halo.addColorStop(1, 'rgba(255, 110, 60, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  const sunGrad = ctx.createLinearGradient(0, sunY - 78, 0, sunY + 78);
  sunGrad.addColorStop(0, '#ffe0a3');
  sunGrad.addColorStop(0.55, '#ffb768');
  sunGrad.addColorStop(1, '#e77a48');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 76, 0, Math.PI * 2);
  ctx.fill();

  // Mountain silhouettes, two ridges, the near one darker.
  drawRidge(ctx, 470, [
    [0, 470], [90, 408], [170, 446], [260, 372], [355, 436], [455, 388],
    [560, 452], [660, 396], [760, 444], [850, 380], [950, 438], [1050, 404],
    [1140, 450], [1280, 414], [1280, 600], [0, 600],
  ], '#4a2b3e');
  drawRidge(ctx, 520, [
    [0, 520], [130, 468], [250, 500], [360, 452], [470, 508], [600, 462],
    [720, 506], [840, 456], [960, 502], [1090, 466], [1200, 504], [1280, 478],
    [1280, 600], [0, 600],
  ], '#2c1b2c');

  // Haze where the sun meets the ground.
  const haze = ctx.createLinearGradient(0, 500, 0, 600);
  haze.addColorStop(0, 'rgba(255, 150, 90, 0)');
  haze.addColorStop(1, 'rgba(255, 150, 90, 0.24)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 500, WIDTH, 100);

  // Ground behind the ring, almost black.
  const groundGrad = ctx.createLinearGradient(0, 560, 0, HEIGHT);
  groundGrad.addColorStop(0, '#191220');
  groundGrad.addColorStop(1, '#0b0810');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, 560, WIDTH, HEIGHT - 560);

  drawRing(ctx, time);
  drawBrazier(ctx, 148, 596, time, 0);
  drawBrazier(ctx, WIDTH - 148, 596, time, 2.2);

  // Drifting embers over the whole arena.
  for (let i = 0; i < 34; i += 1) {
    const speed = 14 + (i % 7) * 5;
    const y = 620 - ((time * speed + i * 47) % 560);
    const x = 60 + ((i * 193.7) % (WIDTH - 120)) + Math.sin(time * 0.8 + i) * 24;
    const alpha = 0.18 + 0.3 * (0.5 + 0.5 * Math.sin(time * 2.3 + i * 1.7));
    const size = 1.5 + (i % 3);
    ctx.fillStyle = `rgba(255, 170, 90, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vignette to keep the eye on the ring.
  const vignette = ctx.createRadialGradient(WIDTH / 2, 420, 220, WIDTH / 2, 420, 780);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawRidge(ctx, baseY, points, color) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  // A faint cold rim on the peaks.
  ctx.strokeStyle = 'rgba(255, 190, 150, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 1; i < points.length - 2; i += 1) {
    ctx.moveTo(points[i][0], points[i][1]);
    ctx.lineTo(points[i + 1][0], points[i + 1][1]);
  }
  ctx.stroke();
}

function drawRing(ctx, time) {
  const cx = WIDTH / 2;
  const cy = 596;
  const rx = 486;
  const ry = 92;

  // Stone rim, a little thicker at the front.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy + 12, rx + 18, ry + 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#241a26';
  ctx.fill();

  const floor = ctx.createLinearGradient(0, cy - ry, 0, cy + ry + 16);
  floor.addColorStop(0, '#4b3a45');
  floor.addColorStop(0.45, '#3b2e39');
  floor.addColorStop(1, '#241b27');
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = floor;
  ctx.fill();

  // Concentric courses of stone.
  ctx.strokeStyle = 'rgba(18, 12, 18, 0.55)';
  ctx.lineWidth = 2;
  for (let ring = 1; ring <= 4; ring += 1) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * (ring / 5), ry * (ring / 5), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let spoke = 0; spoke < 16; spoke += 1) {
    const angle = (spoke / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * rx * 0.2, cy + Math.sin(angle) * ry * 0.2);
    ctx.lineTo(cx + Math.cos(angle) * rx * 0.98, cy + Math.sin(angle) * ry * 0.98);
    ctx.stroke();
  }

  // Centre emblem: a burnt sigil under the fighters' feet.
  ctx.strokeStyle = 'rgba(255, 140, 70, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 138, 27, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 190, 110, 0.22)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 20);
  ctx.lineTo(cx + 58, cy + 14);
  ctx.lineTo(cx - 58, cy + 14);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, 174, 34, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(20, 12, 18, 0.6)';
  ctx.stroke();

  // Front highlight on the rim.
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, rx, ry, 0, 0.15, Math.PI - 0.15);
  ctx.strokeStyle = 'rgba(255, 160, 100, 0.2)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Two boundary stones at the ring's edge, markers for the wall.
  for (const x of [RING_LEFT - 20, RING_RIGHT + 20]) {
    ctx.fillStyle = '#2b1f2b';
    ctx.beginPath();
    ctx.moveTo(x - 12, 600);
    ctx.lineTo(x - 9, 560);
    ctx.lineTo(x + 9, 560);
    ctx.lineTo(x + 12, 600);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255, 150, 90, ${0.2 + 0.1 * Math.sin(time * 2)})`;
    ctx.fillRect(x - 3, 566, 6, 6);
  }
}

function drawBrazier(ctx, x, baseY, time, phase) {
  ctx.save();
  // Pedestal.
  const ped = ctx.createLinearGradient(x - 26, 0, x + 26, 0);
  ped.addColorStop(0, '#211820');
  ped.addColorStop(0.5, '#3c2c35');
  ped.addColorStop(1, '#1c141b');
  ctx.fillStyle = ped;
  ctx.beginPath();
  ctx.moveTo(x - 22, baseY);
  ctx.lineTo(x - 13, baseY - 62);
  ctx.lineTo(x + 13, baseY - 62);
  ctx.lineTo(x + 22, baseY);
  ctx.closePath();
  ctx.fill();
  // Bowl.
  ctx.fillStyle = '#2e222b';
  ctx.beginPath();
  ctx.ellipse(x, baseY - 68, 30, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a343a';
  ctx.beginPath();
  ctx.ellipse(x, baseY - 70, 28, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fire glow.
  const glow = ctx.createRadialGradient(x, baseY - 96, 6, x, baseY - 96, 128);
  glow.addColorStop(0, 'rgba(255, 190, 110, 0.5)');
  glow.addColorStop(0.5, 'rgba(255, 110, 50, 0.14)');
  glow.addColorStop(1, 'rgba(255, 80, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 140, baseY - 236, 280, 280);

  // Flame tongues.
  const flick = 0.6 + 0.4 * Math.sin(time * 7 + phase) + 0.15 * Math.sin(time * 13 + phase * 2);
  const tongues = [
    { dx: 0, h: 62, w: 22, color: '#ffcf7a' },
    { dx: -12, h: 44, w: 15, color: '#ff8b3a' },
    { dx: 13, h: 50, w: 16, color: '#ff9f45' },
  ];
  for (const tongue of tongues) {
    const height = tongue.h * (0.75 + 0.35 * flick);
    const grad = ctx.createLinearGradient(0, baseY - 72 - height, 0, baseY - 66);
    grad.addColorStop(0, 'rgba(255, 230, 160, 0.15)');
    grad.addColorStop(0.45, tongue.color);
    grad.addColorStop(1, 'rgba(180, 50, 20, 0.9)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x + tongue.dx - tongue.w, baseY - 68);
    ctx.quadraticCurveTo(x + tongue.dx - tongue.w * 0.4, baseY - 70 - height * 0.7, x + tongue.dx, baseY - 70 - height);
    ctx.quadraticCurveTo(x + tongue.dx + tongue.w * 0.5, baseY - 70 - height * 0.6, x + tongue.dx + tongue.w, baseY - 68);
    ctx.closePath();
    ctx.fill();
  }
  // Coals.
  ctx.fillStyle = 'rgba(255, 170, 90, 0.75)';
  for (let i = 0; i < 5; i += 1) {
    const cx = x - 16 + i * 8;
    const cy = baseY - 72 + Math.sin(time * 3 + i) * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- fighters

function limb(ctx, x1, y1, x2, y2, width, color, bend = 0) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  const mx = (x1 + x2) / 2 + bend;
  const my = (y1 + y2) / 2;
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();
}

function plate(ctx, points, fill, stroke, lineWidth = 2) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawCrescent(ctx, x, y, angle, scale, colors, glow) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  // Long haft so the blade reads as carried, not floating.
  ctx.strokeStyle = '#2a1b16';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(6, 0);
  ctx.stroke();
  ctx.strokeStyle = colors.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.lineTo(-8, 0);
  ctx.stroke();
  // Crossguard.
  ctx.strokeStyle = colors.steelLight;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(2, -9);
  ctx.lineTo(2, 9);
  ctx.stroke();
  // The crescent: an arc band, wide at the belly, hot along the cutting edge.
  ctx.beginPath();
  ctx.arc(18, 0, 42, -1.28, 1.28);
  ctx.arc(18, 0, 19, 1.12, -1.12, true);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, -42, 0, 42);
  grad.addColorStop(0, '#f3e6d2');
  grad.addColorStop(0.45, '#a9a3ad');
  grad.addColorStop(0.62, '#d9a06e');
  grad.addColorStop(1, '#ffe0b0');
  ctx.fillStyle = grad;
  if (glow) {
    ctx.shadowColor = colors.bladeEdge;
    ctx.shadowBlur = glow;
  }
  ctx.fill();
  ctx.strokeStyle = colors.bladeEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawTwinBlade(ctx, x, y, angle, length, colors, glow) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (glow) {
    ctx.shadowColor = colors.bladeEdge;
    ctx.shadowBlur = glow;
  }
  ctx.fillStyle = colors.blade;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(length - 10, -3);
  ctx.lineTo(length, 0);
  ctx.lineTo(length - 10, 3);
  ctx.lineTo(0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = colors.bladeEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = colors.cloth;
  ctx.fillRect(-9, -3, 10, 6);
  ctx.restore();
}

export function drawFighter(ctx, f, time) {
  if (!f) return;
  const c = f.cfg.colors;
  const h = f.cfg.bodyH;
  const isCinder = f.key === 'cinder';
  const lying = f.state === 'knockdown' || f.state === 'ko';
  const attacking = f.state === 'attack' && f.move;
  const move = f.move;
  const phase = attacking ? phaseOf(move, f.frame) : 'idle';
  const progress = attacking ? Math.min(1, f.frame / move.total) : 0;
  const walk = f.state === 'walk' ? Math.sin(f.walkPhase) : 0;
  const idle = Math.sin(f.anim * 0.07 + (f.side === 'p2' ? 1.6 : 0));
  const blocking = f.state === 'block';
  const stunned = f.state === 'hitstun';

  // Ground shadow stays put even when the body is airborne.
  const airLift = Math.max(0, GROUND - f.y);
  ctx.save();
  ctx.globalAlpha = 0.5 - Math.min(0.32, airLift / 320);
  ctx.fillStyle = '#05030a';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND + 4, f.hurtW * 0.72, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(f.x, f.y);

  if (lying) {
    const squash = Math.min(1, Math.abs(f.y - GROUND) < 1 ? 1 : 0.4);
    ctx.translate(f.facing * 8, -12 + (1 - squash) * 4);
    ctx.rotate(-1.42 * squash);
  }
  ctx.scale(f.facing, 1);
  ctx.scale(f.cfg.art, f.cfg.art);

  let lean = 0;
  if (stunned) lean = -0.16;
  if (blocking) lean = 0.07;
  if (attacking) lean = phase === 'startup' ? -0.12 : 0.16;
  if (f.state === 'dash') lean = 0.3;
  ctx.translate(0, -h * 0.46);
  ctx.rotate(lean);
  ctx.translate(0, h * 0.46);

  const lift = f.airborne ? 0 : 0;
  const bob = f.airborne ? 0 : idle * (isCinder ? 1.6 : 2.2);
  ctx.translate(0, lift + bob * 0.3);

  const hipY = -h * 0.46;
  const chestY = -h * 0.66;
  const shoulderY = -h * 0.78;
  const headY = -h * 0.92;

  // Legs. Cinder's are tree trunks, Rime's are quick little springs.
  const legW = isCinder ? 17 : 11;
  const legColor = isCinder ? c.plateDark : c.steel;
  let frontFootX = 14 + walk * 12;
  let backFootX = -14 - walk * 12;
  let frontFootY = 0;
  let backFootY = 0;
  if (f.airborne) {
    frontFootX = 16;
    backFootX = -12;
    frontFootY = -h * 0.1;
    backFootY = -h * 0.04;
  }
  if (blocking) {
    frontFootX = 18;
    backFootX = -18;
  }
  if (attacking && move.id === 'sweep') {
    frontFootX = 8;
    backFootX = -22;
  }
  // Back leg first.
  limb(ctx, -8, hipY, backFootX, backFootY - 8, legW, legColor, -4);
  plate(ctx, [
    [backFootX - 11, backFootY - 8],
    [backFootX + 12, backFootY - 10],
    [backFootX + 15, backFootY],
    [backFootX - 12, backFootY + 2],
  ], isCinder ? c.steel : c.plateDark);
  // Front leg.
  limb(ctx, 8, hipY, frontFootX, frontFootY - 8, legW, legColor, 4);
  plate(ctx, [
    [frontFootX - 10, frontFootY - 8],
    [frontFootX + 14, frontFootY - 10],
    [frontFootX + 17, frontFootY],
    [frontFootX - 11, frontFootY + 2],
  ], isCinder ? c.steel : c.plateDark, c.trim, 1.5);

  // Cloth / coat tails behind.
  if (isCinder) {
    plate(ctx, [
      [-14, hipY + 4],
      [10, hipY + 2],
      [22, hipY + 38],
      [-2, hipY + 30],
      [-24, hipY + 44],
    ], c.cloth, c.trim, 1.2);
  } else {
    const sway = Math.sin(time * 4 + f.anim * 0.05) * 8;
    plate(ctx, [
      [-10, hipY - 2],
      [12, hipY - 2],
      [26 + sway, hipY + 34],
      [-6, hipY + 40],
      [-30 + sway * 0.6, hipY + 22],
    ], c.cloth, c.trim, 1.2);
  }

  // Torso.
  if (isCinder) {
    plate(ctx, [
      [-27, shoulderY + 4],
      [24, shoulderY],
      [20, chestY + 10],
      [27, hipY],
      [-20, hipY],
      [-26, chestY + 8],
    ], c.plate, '#1a1018', 2);
    // Chest bevel and ember cracks.
    plate(ctx, [
      [-14, shoulderY + 10],
      [18, shoulderY + 8],
      [12, chestY + 12],
      [-10, chestY + 14],
    ], c.plateDark);
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2;
    ctx.shadowColor = c.trim;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(-6, chestY + 4);
    ctx.lineTo(2, chestY + 18);
    ctx.lineTo(-4, chestY + 26);
    ctx.moveTo(10, chestY + 2);
    ctx.lineTo(6, chestY + 14);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else {
    plate(ctx, [
      [-16, shoulderY + 2],
      [15, shoulderY],
      [12, chestY + 8],
      [16, hipY + 2],
      [-12, hipY + 2],
      [-17, chestY + 8],
    ], c.plate, '#0c1622', 2);
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, shoulderY + 10);
    ctx.lineTo(10, chestY + 16);
    ctx.stroke();
  }

  // Shoulders / pauldrons.
  if (isCinder) {
    plate(ctx, [
      [-30, shoulderY + 6],
      [-14, shoulderY - 8],
      [-2, shoulderY + 2],
      [-6, shoulderY + 18],
      [-24, shoulderY + 20],
    ], c.steel, c.trim, 2);
    plate(ctx, [
      [6, shoulderY - 6],
      [24, shoulderY - 10],
      [34, shoulderY + 2],
      [26, shoulderY + 18],
      [10, shoulderY + 14],
    ], c.steelLight, c.trim, 2);
  } else {
    plate(ctx, [
      [-22, shoulderY + 4],
      [-12, shoulderY - 4],
      [-4, shoulderY + 8],
      [-14, shoulderY + 16],
    ], c.steel);
    plate(ctx, [
      [2, shoulderY - 4],
      [14, shoulderY - 6],
      [20, shoulderY + 4],
      [10, shoulderY + 12],
    ], c.steelLight, c.trim, 1.2);
  }

  // Head.
  ctx.save();
  ctx.translate(0, headY);
  if (isCinder) {
    // Helm with two swept horns and a burning visor slit.
    plate(ctx, [
      [-16, 8],
      [-18, -12],
      [-4, -22],
      [12, -18],
      [16, -2],
      [10, 12],
      [-8, 14],
    ], c.steel, c.trim, 2);
    plate(ctx, [
      [-15, -12],
      [-34, -26],
      [-40, -42],
      [-24, -30],
      [-10, -20],
    ], c.steelLight, c.trim, 1.5);
    plate(ctx, [
      [8, -16],
      [24, -34],
      [30, -48],
      [16, -30],
      [4, -20],
    ], c.steelLight, c.trim, 1.5);
    ctx.fillStyle = c.eye;
    ctx.shadowColor = c.eye;
    ctx.shadowBlur = 12;
    ctx.fillRect(-10, -3, 20, 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = c.cloth;
    ctx.fillRect(-12, 8, 22, 3);
  } else {
    // Hood, mask, two ice-bright eyes, and a scarf tail.
    plate(ctx, [
      [-14, 10],
      [-17, -10],
      [-2, -24],
      [13, -16],
      [15, 2],
      [8, 14],
      [-8, 15],
    ], c.plate, c.trim, 2);
    plate(ctx, [
      [-14, -6],
      [-28, -20],
      [-34, -36],
      [-18, -26],
      [-6, -16],
    ], c.plateDark, c.trim, 1.2);
    ctx.fillStyle = '#0a111c';
    ctx.beginPath();
    ctx.ellipse(1, 0, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.eye;
    ctx.shadowColor = c.eye;
    ctx.shadowBlur = 10;
    ctx.fillRect(-6, -2, 6, 3);
    ctx.fillRect(3, -2, 6, 3);
    ctx.shadowBlur = 0;
    // Scarf ring.
    plate(ctx, [
      [-13, 8],
      [12, 8],
      [10, 15],
      [-11, 15],
    ], c.trim, null);
  }
  ctx.restore();

  // Scarf tail, long and animated on the back.
  if (!isCinder) {
    const wave = Math.sin(time * 5 + f.anim * 0.06) * 14;
    ctx.strokeStyle = c.plate;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, shoulderY + 6);
    ctx.quadraticCurveTo(-52, shoulderY - 6 + wave * 0.4, -78, shoulderY + 18 + wave);
    ctx.quadraticCurveTo(-96, shoulderY + 40 + wave * 0.5, -112, shoulderY + 30 + wave * 1.2);
    ctx.stroke();
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    // A rag of cape for Cinder.
    const wave = Math.sin(time * 3.2 + f.anim * 0.05) * 6;
    plate(ctx, [
      [-18, shoulderY + 4],
      [-6, shoulderY + 10],
      [-14 + wave, shoulderY + 58],
      [-40 + wave, shoulderY + 44],
      [-34, shoulderY + 16],
    ], c.plateDark, c.trim, 1);
  }

  // Arms + weapon. The front arm carries the attack.
  const shoulderFront = { x: isCinder ? 22 : 15, y: shoulderY + 6 };
  const shoulderBack = { x: isCinder ? -20 : -13, y: shoulderY + 8 };
  const armW = isCinder ? 15 : 9;
  const armColor = isCinder ? c.plateDark : c.steel;

  // Back arm pose.
  let backHand = { x: shoulderBack.x - 16, y: shoulderY + 34 };
  if (blocking) backHand = { x: 6, y: shoulderY + 12 };
  else if (stunned) backHand = { x: shoulderBack.x - 26, y: shoulderY - 4 };
  else if (f.airborne) backHand = { x: shoulderBack.x - 22, y: shoulderY - 2 };
  limb(ctx, shoulderBack.x, shoulderBack.y, backHand.x, backHand.y, armW, armColor, -8);

  // Front arm: depends on the move.
  let hand = { x: shoulderFront.x + 16, y: shoulderY + 30 };
  let weaponAngle = 0.35;
  let weaponScale = isCinder ? 1 : 1;
  let weaponGlow = 4;

  if (attacking) {
    const windup = phase === 'startup';
    if (move.id === 'jab') {
      hand = windup ? { x: shoulderFront.x + 10, y: shoulderY + 10 } : { x: 38 + move.range * 0.45, y: shoulderY + 12 };
      weaponAngle = windup ? -0.9 : -0.15;
    } else if (move.id === 'heavy') {
      const swing = windup ? -1 : Math.min(1, Math.max(0, (progress - 0.35) * 2.4));
      hand = { x: shoulderFront.x + 18 + swing * 46, y: shoulderY - 6 + swing * 26 };
      weaponAngle = windup ? -2 : -2 + swing * 2.3;
      weaponGlow = phase === 'active' ? 18 : 8;
    } else if (move.id === 'sweep') {
      hand = { x: 34, y: hipY - 6 };
      weaponAngle = 1.1;
    } else if (move.id === 'air') {
      hand = { x: 34, y: shoulderY + 14 };
      weaponAngle = phase === 'active' ? 1.1 : -0.4;
      weaponGlow = 12;
    } else if (move.id === 'special') {
      hand = { x: 44 + move.range * 0.35, y: shoulderY + 4 };
      weaponAngle = 0.1;
      weaponGlow = 24;
      weaponScale = 1.15;
    }
  } else if (blocking) {
    hand = { x: 20, y: shoulderY + 16 };
    weaponAngle = -0.9;
    weaponScale = 0.8;
  } else if (stunned) {
    hand = { x: 24, y: shoulderY - 2 };
    weaponAngle = 1.4;
  } else if (f.airborne) {
    hand = { x: 28, y: shoulderY + 18 };
    weaponAngle = 0.8;
  } else if (f.state === 'walk') {
    hand = { x: shoulderFront.x + 12, y: shoulderY + 30 + walk * 4 };
  }

  limb(ctx, shoulderFront.x, shoulderFront.y, hand.x, hand.y, armW + 1, armColor, 6);
  // Gauntlet.
  ctx.fillStyle = isCinder ? c.steelLight : c.trim;
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, isCinder ? 8 : 5.5, 0, Math.PI * 2);
  ctx.fill();

  if (isCinder) {
    drawCrescent(ctx, hand.x, hand.y, weaponAngle, weaponScale, c, weaponGlow);
  } else {
    const dbl = blocking || attacking ? 1 : 0.9;
    drawTwinBlade(ctx, hand.x, hand.y, weaponAngle, 46 * dbl, c, weaponGlow);
    // Second blade in the back hand.
    drawTwinBlade(ctx, backHand.x, backHand.y, blocking ? -0.4 : 1.9, 34, c, 3);
  }

  // Blurred streak behind the weapon during the active window.
  if (attacking) {
    traceSlash(ctx, f, move, phase, progress, isCinder);
  }

  // Block shield.
  if (blocking && f.blockFlash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.blockFlash / 8);
    ctx.strokeStyle = c.trimHot;
    ctx.lineWidth = 4;
    ctx.shadowColor = c.trim;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(26, shoulderY + 24, 42, -1.2, 1.2);
    ctx.stroke();
    ctx.restore();
  } else if (blocking) {
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.08 * Math.sin(time * 6);
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(22, shoulderY + 24, 40, -1.1, 1.1);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function traceSlash(ctx, f, move, phase, progress, isCinder) {
  if (phase === 'startup') return;
  const c = f.cfg.colors;
  const shoulderY = -f.cfg.bodyH * 0.78;
  const fade = phase === 'active' ? 0.75 : 0.25;
  const span = Math.min(1, (progress - move.startup / move.total) * 2.2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = fade * (1 - span * 0.4);
  ctx.strokeStyle = c.bladeEdge;
  ctx.lineWidth = isCinder ? 14 : 8;
  ctx.lineCap = 'round';
  ctx.shadowColor = c.bladeEdge;
  ctx.shadowBlur = 26;
  ctx.beginPath();
  if (move.id === 'sweep') {
    ctx.arc(18, shoulderY + 66, move.range * 0.72, 0.5, 2.2);
  } else if (move.id === 'air') {
    ctx.arc(16, shoulderY + 20, move.range * 0.6, -0.6, 1.5);
  } else if (move.id === 'special') {
    ctx.arc(30, shoulderY + 26, move.range * 0.55, -1.4, 1.2);
  } else {
    ctx.arc(22, shoulderY + 20, move.range * 0.7, -1.7, 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- effects

export function drawEffects(ctx, world) {
  ctx.save();
  for (const effect of world.effects) {
    const life = Math.max(0, effect.life / (effect.max ?? 1));
    if (effect.type === 'spark') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, life * 1.6);
      ctx.fillStyle = effect.color;
      const s = effect.size * (0.4 + life * 0.9);
      ctx.beginPath();
      for (let i = 0; i < 4; i += 1) {
        const angle = (i / 4) * Math.PI * 2 + effect.life * 0.15;
        ctx.lineTo(effect.x + Math.cos(angle) * s * 2, effect.y + Math.sin(angle) * s * 2);
        const mid = angle + Math.PI / 4;
        ctx.lineTo(effect.x + Math.cos(mid) * s * 0.6, effect.y + Math.sin(mid) * s * 0.6);
      }
      ctx.closePath();
      ctx.fill();
    } else if (effect.type === 'ring') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = life * 0.8;
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 3 + 4 * life;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (effect.type === 'flash') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = life * 0.5;
      const grad = ctx.createRadialGradient(effect.x, effect.y, 2, effect.x, effect.y, effect.r);
      grad.addColorStop(0, effect.color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (effect.type === 'damage') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, life * 2.2);
      ctx.font = `${effect.crit ? 900 : 800} ${effect.crit ? 40 : 28}px ${DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(16, 8, 14, 0.9)';
      ctx.strokeText(effect.text, effect.x, effect.y);
      ctx.fillStyle = effect.color;
      ctx.fillText(effect.text, effect.x, effect.y);
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- HUD

function drawHealthBar(ctx, f, left, world) {
  const w = 468;
  const barH = 26;
  const x = left ? 42 : WIDTH - 42 - w;
  const y = 32;
  const colors = f.cfg.colors;
  const hpPct = Math.max(0, f.hp / f.maxHp);
  const ghostPct = Math.max(0, f.ghost / f.maxHp);

  // Backing plate with an angled inner edge.
  ctx.save();
  const slant = 18;
  ctx.beginPath();
  if (left) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w - slant, y + barH);
    ctx.lineTo(x, y + barH);
  } else {
    ctx.moveTo(x + w, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x + slant, y + barH);
    ctx.lineTo(x + w, y + barH);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(10, 7, 14, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 210, 170, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ghost (recent damage) then the live health.
  const inset = 4;
  const innerW = w - inset * 2;
  const innerH = barH - inset * 2;
  const innerX = x + inset;
  const innerY = y + inset;
  ctx.save();
  ctx.beginPath();
  if (left) {
    ctx.rect(innerX, innerY, innerW, innerH);
  } else {
    ctx.rect(innerX, innerY, innerW, innerH);
  }
  ctx.clip();

  const ghostW = innerW * ghostPct;
  const hpW = innerW * hpPct;
  const ghostX = left ? innerX : innerX + innerW - ghostW;
  ctx.fillStyle = 'rgba(255, 226, 190, 0.5)';
  ctx.fillRect(ghostX, innerY, ghostW, innerH);

  const hpX = left ? innerX : innerX + innerW - hpW;
  const grad = ctx.createLinearGradient(hpX, 0, hpX + hpW, 0);
  grad.addColorStop(0, colors.bar);
  grad.addColorStop(0.6, colors.trim);
  grad.addColorStop(1, colors.trimHot);
  ctx.fillStyle = grad;
  ctx.fillRect(hpX, innerY, hpW, innerH);
  // Sheen.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(hpX, innerY, hpW, innerH * 0.36);
  ctx.restore();

  // Segments every 10%.
  ctx.strokeStyle = 'rgba(10, 6, 12, 0.45)';
  ctx.lineWidth = 1.5;
  for (let s = 1; s < 10; s += 1) {
    const sx = innerX + (innerW / 10) * s;
    ctx.beginPath();
    ctx.moveTo(sx, innerY);
    ctx.lineTo(sx, innerY + innerH);
    ctx.stroke();
  }
  ctx.restore();

  // Name + title.
  const nameX = left ? x + 2 : x + w - 2;
  label(ctx, f.cfg.name, nameX, y + barH + 26, 22, colors.trimHot, 800, left ? 'left' : 'right', DISPLAY);
  label(ctx, f.cfg.epithet, left ? nameX + 118 : nameX - 118, y + barH + 25, 13, 'rgba(240, 220, 210, 0.6)', 600, left ? 'left' : 'right');

  // Round pips beside the name.
  const pipX = left ? x + 250 : x + w - 250;
  for (let i = 0; i < 2; i += 1) {
    const px = left ? pipX + i * 26 : pipX - i * 26;
    ctx.beginPath();
    ctx.arc(px, y + barH + 19, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < f.score ? colors.trim : 'rgba(20, 14, 24, 0.8)';
    ctx.fill();
    ctx.strokeStyle = colors.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (i < f.score) {
      ctx.shadowColor = colors.trim;
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // Meter bar: 0-100 with a notch at the 50-point burst cost.
  const meterW = 300;
  const meterH = 11;
  const meterX = left ? x + 2 : x + w - meterW - 2;
  const meterY = y + barH + 36;
  ctx.fillStyle = 'rgba(8, 5, 12, 0.8)';
  roundRect(ctx, meterX, meterY, meterW, meterH, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 190, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const meterPct = f.meter / MAX_METER;
  const fillW = meterW * meterPct;
  const fillX = left ? meterX : meterX + meterW - fillW;
  const meterGrad = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
  meterGrad.addColorStop(0, colors.gauge);
  meterGrad.addColorStop(1, colors.trimHot);
  ctx.fillStyle = meterGrad;
  if (f.meter >= 50) {
    ctx.shadowColor = colors.gauge;
    ctx.shadowBlur = 12;
  }
  ctx.fillRect(fillX, meterY, fillW, meterH);
  ctx.shadowBlur = 0;
  // Cost notch.
  ctx.strokeStyle = 'rgba(255, 250, 235, 0.75)';
  ctx.lineWidth = 2;
  const notch = left ? meterX + meterW / 2 : meterX + meterW / 2;
  ctx.beginPath();
  ctx.moveTo(notch, meterY - 2);
  ctx.lineTo(notch, meterY + meterH + 2);
  ctx.stroke();
  label(
    ctx,
    f.meter >= 50 ? 'BURST READY' : 'METER',
    left ? meterX + meterW + 10 : meterX - 10,
    meterY + 10,
    12,
    f.meter >= 50 ? colors.trimHot : 'rgba(230, 210, 200, 0.45)',
    700,
    left ? 'left' : 'right',
  );
}

function drawTimer(ctx, world) {
  const urgent = world.timer <= 600 && world.phase === 'fight';
  const secs = Math.ceil(world.timer / 60);
  const text = String(secs).padStart(2, '0');
  const cx = WIDTH / 2;
  const cy = 54;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(angle) * 56;
    const py = Math.sin(angle) * 44;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(10, 7, 14, 0.88)';
  ctx.fill();
  ctx.strokeStyle = urgent ? 'rgba(255, 120, 90, 0.9)' : 'rgba(255, 205, 160, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.font = `900 50px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = urgent ? '#ff8a6a' : '#ffe6c4';
  if (urgent) {
    ctx.shadowColor = '#ff5630';
    ctx.shadowBlur = 20;
  }
  ctx.fillText(text, 0, 3);
  ctx.restore();
  label(ctx, 'ROUND ' + world.round, cx, cy + 62, 12, 'rgba(255, 220, 190, 0.6)', 700, 'center');
  // Round clock fill arc under the hexagon.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 180, 120, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  const pct = Math.max(0, world.timer / ROUND_FRAMES);
  ctx.moveTo(cx - 70, cy + 44);
  ctx.lineTo(cx - 70 + 140 * pct, cy + 44);
  ctx.stroke();
  ctx.restore();
}

function drawCombo(ctx, f, side) {
  if (f.combo < 2 || f.comboTimer <= 0) return;
  const pop = Math.min(1, f.comboFlash / 8);
  const scale = 1 + pop * 0.35;
  const x = side === 0 ? f.x - 30 : f.x + 30;
  const y = f.y - f.hurtH - 54;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.textAlign = side === 0 ? 'right' : 'left';
  ctx.font = `900 34px ${DISPLAY}`;
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(10, 6, 12, 0.9)';
  ctx.strokeText(`${f.combo} HIT`, 0, 0);
  const grad = ctx.createLinearGradient(0, -30, 0, 10);
  grad.addColorStop(0, '#fff2c8');
  grad.addColorStop(1, f.cfg.colors.trim);
  ctx.fillStyle = grad;
  ctx.fillText(`${f.combo} HIT`, 0, 0);
  ctx.font = `800 15px ${UI}`;
  ctx.fillStyle = 'rgba(255, 235, 210, 0.85)';
  ctx.fillText(f.combo >= 4 ? 'COMBO!' : 'CHAIN', 0, 20);
  ctx.restore();
}

export function drawHUD(ctx, world) {
  drawHealthBar(ctx, world.p1, true, world);
  drawHealthBar(ctx, world.p2, false, world);
  drawTimer(ctx, world);
  drawCombo(ctx, world.p1, 0);
  drawCombo(ctx, world.p2, 1);
  // Global key hints.
  label(ctx, 'P PAUSE', WIDTH / 2 - 74, HEIGHT - 12, 12, 'rgba(240, 215, 200, 0.38)', 700, 'center');
  label(ctx, 'R RESTART', WIDTH / 2, HEIGHT - 12, 12, 'rgba(240, 215, 200, 0.38)', 700, 'center');
  label(ctx, 'U MUTE', WIDTH / 2 + 82, HEIGHT - 12, 12, 'rgba(240, 215, 200, 0.38)', 700, 'center');
}

export function drawBanner(ctx, world) {
  const banner = world.banner;
  if (!banner || banner.delay > 0) return;
  const t = banner.timer / banner.max;
  const appear = Math.min(1, (1 - t) * 6);
  const scale = 0.7 + appear * 0.3 + (1 - t) * 0.06;
  const alpha = Math.min(1, t * 4);
  const isKo = banner.tone === 'ko';
  const color = isKo ? '#ffd9a0' : banner.tone === 'fight' ? '#ffe6b0' : '#fff0d8';
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(WIDTH / 2, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${isKo ? 156 : 92}px ${DISPLAY}`;
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20, 8, 12, 0.9)';
  ctx.strokeText(banner.text, 0, 0);
  const grad = ctx.createLinearGradient(0, -70, 0, 70);
  grad.addColorStop(0, '#fff6d8');
  grad.addColorStop(0.5, color);
  grad.addColorStop(1, isKo ? '#ff6a2e' : '#d9762f');
  ctx.fillStyle = grad;
  ctx.shadowColor = '#ff7a2a';
  ctx.shadowBlur = 34;
  ctx.fillText(banner.text, 0, 0);
  ctx.shadowBlur = 0;
  if (banner.sub) {
    ctx.font = `800 24px ${UI}`;
    ctx.fillStyle = 'rgba(255, 240, 220, 0.92)';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20, 8, 12, 0.8)';
    ctx.strokeText(banner.sub, 0, 82);
    ctx.fillText(banner.sub, 0, 82);
  }
  ctx.restore();
}

export function drawAnnounce(ctx, world) {
  const a = world.announce;
  if (!a) return;
  const t = a.timer / a.max;
  const alpha = Math.min(1, t * 3.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(WIDTH / 2, 196);
  const scale = 0.9 + (1 - t) * 0.18;
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 46px ${DISPLAY}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(20, 8, 12, 0.85)';
  ctx.strokeText(a.text, 0, 0);
  ctx.fillStyle = a.color ?? '#ffe27a';
  ctx.shadowColor = a.color ?? '#ffb347';
  ctx.shadowBlur = 22;
  ctx.fillText(a.text, 0, 0);
  ctx.shadowBlur = 0;
  if (a.sub) {
    ctx.font = `700 15px ${UI}`;
    ctx.fillStyle = 'rgba(255, 242, 220, 0.9)';
    ctx.fillText(a.sub, 0, 32);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- screens

function controlsPanel(ctx, x, y, side) {
  const w = 300;
  const h = 224;
  ctx.save();
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(10, 7, 15, 0.72)';
  ctx.fill();
  ctx.strokeStyle = side === 'p1' ? 'rgba(255, 138, 61, 0.5)' : 'rgba(143, 232, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const color = side === 'p1' ? '#ffb06a' : '#a6ecff';
  label(ctx, side === 'p1' ? 'PLAYER 1 · CINDER' : 'PLAYER 2 · RIME', x + 18, y + 32, 15, color, 800);
  const rows = side === 'p1' ? CONTROLS.p1 : CONTROLS.p2;
  const entries = [
    ['MOVE / DASH', `${rows.move}  (double-tap)`],
    ['JUMP', rows.jump],
    ['BLOCK', `${rows.block}  (hold)`],
    ['JAB / HEAVY', `${rows.jab}  /  ${rows.heavy}`],
    ['SWEEP / BURST', `${rows.sweep}  /  ${rows.special}`],
  ];
  entries.forEach(([name, keys], i) => {
    const rowY = y + 62 + i * 31;
    label(ctx, name, x + 18, rowY, 12, 'rgba(235, 220, 210, 0.55)', 600);
    label(ctx, keys, x + w - 18, rowY, 14, '#fff2e0', 700, 'right');
  });
  ctx.restore();
}

export function drawTitle(ctx, world, ui, time) {
  drawStage(ctx, time);
  // Posed fighters, facing each other.
  const cinder = world.p1;
  const rime = world.p2;
  cinder.resetRound(432, 1);
  rime.resetRound(848, -1);
  cinder.anim = time * 40;
  rime.anim = time * 40;
  // Give them a held ready stance rather than the neutral idle.
  cinder.state = 'idle';
  rime.state = 'idle';
  drawFighter(ctx, cinder, time);
  drawFighter(ctx, rime, time);

  // Legibility veil top and bottom.
  const top = ctx.createLinearGradient(0, 0, 0, 300);
  top.addColorStop(0, 'rgba(8, 5, 12, 0.9)');
  top.addColorStop(1, 'rgba(8, 5, 12, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, WIDTH, 300);
  const bottom = ctx.createLinearGradient(0, 520, 0, HEIGHT);
  bottom.addColorStop(0, 'rgba(8, 5, 12, 0)');
  bottom.addColorStop(1, 'rgba(8, 5, 12, 0.9)');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, 520, WIDTH, HEIGHT - 520);

  label(ctx, 'THE ASHEN RING PRESENTS', WIDTH / 2, 64, 15, 'rgba(255, 194, 140, 0.8)', 800, 'center');
  // Title with a molten gradient.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 104px ${DISPLAY}`;
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(18, 6, 10, 0.95)';
  ctx.strokeText('CINDER CLASH', WIDTH / 2, 140);
  const titleGrad = ctx.createLinearGradient(0, 86, 0, 196);
  titleGrad.addColorStop(0, '#fff6d6');
  titleGrad.addColorStop(0.42, '#ffcc75');
  titleGrad.addColorStop(0.72, '#ff7a33');
  titleGrad.addColorStop(1, '#c8321b');
  ctx.fillStyle = titleGrad;
  ctx.shadowColor = 'rgba(255, 120, 40, 0.85)';
  ctx.shadowBlur = 36;
  ctx.fillText('CINDER CLASH', WIDTH / 2, 140);
  ctx.restore();

  label(ctx, 'CINDER, THE EMBER KNIGHT  \u00b7  RIME, THE FROST DUELIST', WIDTH / 2, 208, 16, 'rgba(255, 226, 200, 0.82)', 700, 'center');
  label(ctx, 'BEST OF THREE ROUNDS  \u00b7  SIXTY SECONDS  \u00b7  ONE KEYBOARD', WIDTH / 2, 234, 13, 'rgba(230, 205, 190, 0.55)', 600, 'center');

  controlsPanel(ctx, 28, 300, 'p1');
  controlsPanel(ctx, WIDTH - 328, 300, 'p2');

  // Mode buttons.
  const { pvp, cpu } = TITLE_BUTTONS;
  const drawButton = (rect, text, active) => {
    ctx.save();
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    if (active) {
      grad.addColorStop(0, 'rgba(255, 150, 70, 0.95)');
      grad.addColorStop(1, 'rgba(170, 48, 22, 0.95)');
    } else {
      grad.addColorStop(0, 'rgba(30, 20, 32, 0.9)');
      grad.addColorStop(1, 'rgba(16, 10, 18, 0.9)');
    }
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = active ? '#ffd9a8' : 'rgba(255, 190, 150, 0.35)';
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.stroke();
    label(ctx, text, rect.x + rect.w / 2, rect.y + rect.h / 2 + 7, 19, active ? '#fff6e2' : 'rgba(255, 220, 200, 0.65)', 900, 'center', DISPLAY);
    ctx.restore();
  };
  label(ctx, 'SELECT MODE  \u00b7  CLICK OR 1 / 2', WIDTH / 2, 592, 12, 'rgba(255, 220, 190, 0.6)', 700, 'center');
  drawButton(pvp, '2 PLAYERS', ui.mode === '2p');
  drawButton(cpu, 'VS CPU', ui.mode === 'cpu');

  const blink = 0.6 + 0.4 * Math.sin(time * 4);
  ctx.save();
  ctx.globalAlpha = blink;
  label(ctx, 'PRESS ENTER OR CLICK TO START', WIDTH / 2, HEIGHT - 18, 17, '#ffe6c0', 800, 'center', DISPLAY);
  ctx.restore();
  label(ctx, 'S BLOCKS · HOLD AWAY TO BLOCK · 50 METER BURSTS', WIDTH / 2, 678, 11, 'rgba(255, 215, 190, 0.42)', 600, 'center');

}

export function drawMuteButton(ctx, muted) {
  const b = MUTE_BUTTON;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  ctx.save();
  roundRect(ctx, b.x, b.y, b.w, b.h, 8);
  ctx.fillStyle = muted ? 'rgba(46, 16, 18, 0.9)' : 'rgba(12, 8, 16, 0.74)';
  ctx.fill();
  ctx.strokeStyle = muted ? 'rgba(255, 122, 92, 0.85)' : 'rgba(255, 220, 190, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Speaker cone, then either sound arcs or a hard cross when muted.
  const ink = muted ? '#ff9a7a' : '#ffe6c8';
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy - 5);
  ctx.lineTo(cx - 5, cy - 5);
  ctx.lineTo(cx + 2, cy - 11);
  ctx.lineTo(cx + 2, cy + 11);
  ctx.lineTo(cx - 5, cy + 5);
  ctx.lineTo(cx - 12, cy + 5);
  ctx.closePath();
  ctx.fill();
  if (muted) {
    ctx.beginPath();
    ctx.moveTo(cx + 7, cy - 7);
    ctx.lineTo(cx + 17, cy + 7);
    ctx.moveTo(cx + 17, cy - 7);
    ctx.lineTo(cx + 7, cy + 7);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx + 3, cy, 8, -0.85, 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 3, cy, 14, -0.8, 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawMatchEnd(ctx, world, time) {
  const winnerIndex = world.matchWinner ?? 0;
  const winner = world.fighters[winnerIndex];
  const loser = world.fighters[1 - winnerIndex];
  const c = winner.cfg.colors;

  // Winner throws an arm up.
  winner.state = 'idle';
  loser.state = 'idle';
  drawFighter(ctx, winner, time);
  drawFighter(ctx, loser, time);

  ctx.save();
  ctx.fillStyle = 'rgba(8, 5, 12, 0.52)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.restore();

  // Radial glow behind the verdict.
  const glow = ctx.createRadialGradient(WIDTH / 2, 250, 40, WIDTH / 2, 250, 420);
  glow.addColorStop(0, `${c.trim}44`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  label(ctx, 'MATCH OVER', WIDTH / 2, 128, 18, 'rgba(255, 220, 190, 0.65)', 800, 'center');
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 118px ${DISPLAY}`;
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(14, 5, 8, 0.95)';
  ctx.strokeText(`${winner.cfg.name} WINS`, WIDTH / 2, 214);
  const grad = ctx.createLinearGradient(0, 150, 0, 280);
  grad.addColorStop(0, '#fff8e0');
  grad.addColorStop(0.55, c.trim);
  grad.addColorStop(1, c.bar);
  ctx.fillStyle = grad;
  ctx.shadowColor = c.trim;
  ctx.shadowBlur = 36;
  ctx.fillText(`${winner.cfg.name} WINS`, WIDTH / 2, 214);
  ctx.restore();

  // Round score.
  const scoreText = `${winner.score}  \u2013  ${loser.score}`;
  label(ctx, scoreText, WIDTH / 2, 320, 64, '#fff2d8', 900, 'center', DISPLAY);
  label(ctx, `ROUNDS  \u00b7  ${winner.cfg.name} ${winner.score}   ${loser.cfg.name} ${loser.score}`, WIDTH / 2, 356, 13, 'rgba(245, 225, 210, 0.6)', 700, 'center');
  label(ctx, winner.combo >= 3 ? `BEST CHAIN: ${winner.combo} HITS` : 'THE ASHES SETTLE', WIDTH / 2, 382, 14, 'rgba(255, 220, 190, 0.7)', 700, 'center');

  // Round-by-round pips.
  for (let i = 0; i < 2; i += 1) {
    const f = winner;
    const px = WIDTH / 2 - 26 + i * 52;
    ctx.beginPath();
    ctx.arc(px, 414, 12, 0, Math.PI * 2);
    ctx.fillStyle = i < f.score ? c.trim : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // A plate under the rematch prompt so it reads over the ring and the fallen fighter.
  ctx.save();
  const plateGrad = ctx.createLinearGradient(0, 608, 0, 700);
  plateGrad.addColorStop(0, 'rgba(10, 6, 14, 0)');
  plateGrad.addColorStop(0.35, 'rgba(10, 6, 14, 0.84)');
  plateGrad.addColorStop(1, 'rgba(10, 6, 14, 0.94)');
  ctx.fillStyle = plateGrad;
  ctx.fillRect(0, 608, WIDTH, 112);
  ctx.restore();
  const blink = 0.55 + 0.45 * Math.sin(time * 4);
  ctx.save();
  ctx.globalAlpha = blink;
  label(ctx, 'PRESS ENTER OR CLICK FOR A REMATCH', WIDTH / 2, 650, 21, '#ffe6c0', 800, 'center', DISPLAY);
  ctx.restore();
  label(ctx, 'R RESTART MATCH   \u00b7   U MUTE   \u00b7   ESC BACK TO TITLE', WIDTH / 2, 528, 13, 'rgba(255, 220, 195, 0.55)', 600, 'center');
}

export function drawPause(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 4, 10, 0.66)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  glowLabel(ctx, 'PAUSED', WIDTH / 2, 288, 92, '#ffe6c4', '#ff8a3d');
  label(ctx, 'P OR ESC TO RESUME  \u00b7  R RESTART  \u00b7  U MUTE', WIDTH / 2, 360, 16, 'rgba(255, 230, 210, 0.8)', 700, 'center');
  label(ctx, `${world.p1.cfg.name} ${world.p1.score} \u2013 ${world.p2.score} ${world.p2.cfg.name}`, WIDTH / 2, 396, 18, 'rgba(255, 200, 160, 0.8)', 800, 'center');
  ctx.restore();
}

export function drawScreenFlash(ctx, world) {
  if (world.flash <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = Math.min(0.85, world.flash * 0.75);
  ctx.fillStyle = '#fff3d8';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.restore();
}
