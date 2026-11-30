// The arena: two fighters, best of three rounds, a 60-second clock, and every rule that
// connects a move to a result. This is also where the feel lives — hitstop freezes both
// bodies, hits throw sparks and damage numbers, counters shout, knocked-out fighters get a
// short slow-motion, and the camera shakes on the heavy stuff.

import { GROUND, RING_LEFT, RING_RIGHT, ROUND_FRAMES, ROUNDS_TO_WIN, STEP, MAX_METER } from './config.js';
import { Fighter } from './fighter.js';
import { phaseOf } from './moves.js';
import { createRng, range } from './random.js';

const INTRO_FRAMES = 100;
const ROUND_OVER_FRAMES = 168;
const SLOWMO_FRAMES = 56;

export class World {
  constructor(seed = 1) {
    this.rng = createRng(seed);
    this.audio = null;
    this.mode = '2p';
    this.seed = seed;
    this.fighters = [new Fighter('cinder', 'p1'), new Fighter('rime', 'p2')];
    this.phase = 'title';
    this.frames = 0;
    this.time = 0;
    this.effects = [];
    this.embers = [];
    this.hitLog = [];
    this.lastHit = null;
    this.shake = 0;
    this.flash = 0;
    this.slowmo = 0;
    this.freeze = 0;
    this.round = 1;
    this.timer = ROUND_FRAMES;
    this.banner = null;
    this.announce = null;
    this.matchWinner = null;
    this.roundWinner = null;
    this.phaseTimer = 0;
    this.cpuPad = null;
    this.startPose = true;
    this.resetToTitle();
  }

  get p1() {
    return this.fighters[0];
  }

  get p2() {
    return this.fighters[1];
  }

  resetToTitle() {
    this.fighters[0].resetMatch();
    this.fighters[1].resetMatch();
    this.fighters[0].resetRound(470, 1);
    this.fighters[1].resetRound(810, -1);
    this.phase = 'title';
    this.round = 1;
    this.timer = ROUND_FRAMES;
    this.effects = [];
    this.banner = null;
    this.announce = null;
    this.matchWinner = null;
    this.shake = 0;
    this.slowmo = 0;
    this.flash = 0;
  }

  startMatch(mode = '2p') {
    this.mode = mode;
    this.fighters[0].resetMatch();
    this.fighters[1].resetMatch();
    this.hitLog = [];
    this.round = 1;
    this.matchWinner = null;
    this.shake = 0;
    this.slowmo = 0;
    this.flash = 0;
    this.beginRound();
  }

  beginRound() {
    const [a, b] = this.fighters;
    a.resetRound(452, 1);
    b.resetRound(828, -1);
    a.meter = Math.min(MAX_METER, a.meter);
    b.meter = Math.min(MAX_METER, b.meter);
    this.timer = ROUND_FRAMES;
    this.phase = 'intro';
    this.phaseTimer = INTRO_FRAMES;
    this.roundWinner = null;
    this.effects = [];
    this.announce = null;
    this.lastHit = null;
    this.banner = {
      text: `ROUND ${this.round}`,
      sub: this.round === 3 ? 'FINAL ROUND' : '',
      timer: INTRO_FRAMES,
      max: INTRO_FRAMES,
      delay: 0,
      tone: 'round',
    };
  }

  /** One fixed 60 Hz frame. `pads` = { p1, p2 } from input.js (or a scripted stand-in). */
  stepFrame(pads) {
    this.frames += 1;
    this.time += STEP;
    this.updateBanner();
    this.updateAnnounce();
    this.updateEffects();
    this.shake *= 0.86;
    if (this.shake < 0.1) this.shake = 0;
    this.flash *= 0.82;

    const frozen = this.slowmo > 0 && this.frames % 3 !== 0;
    if (this.slowmo > 0) this.slowmo -= 1;

    const p1Pad = pads?.p1 ?? {};
    const p2Pad = pads?.p2 ?? {};

    if (this.phase === 'fight' && !frozen) {
      this.p1.update(p1Pad, this.p2, this);
      this.p2.update(p2Pad, this.p1, this);
      this.resolveHits();
      this.timer -= 1;
      if (this.timer <= 0) {
        this.timer = 0;
        this.finishRound(this.hpLeader(), 'TIME');
      }
      for (const fighter of this.fighters) {
        if (fighter.hp <= 0 && this.phase === 'fight') {
          this.finishRound(fighter === this.p1 ? 1 : 0, 'KO');
        }
      }
    } else if (this.phase === 'intro') {
      if (!frozen) {
        this.p1.update({}, this.p2, this);
        this.p2.update({}, this.p1, this);
        this.phaseTimer -= 1;
        if (this.phaseTimer === 0) {
          this.phase = 'fight';
          this.banner = { text: 'FIGHT!', sub: '', timer: 54, max: 54, delay: 0, tone: 'fight' };
          if (this.audio) this.audio.jingle();
        }
      }
    } else if (this.phase === 'roundover') {
      // Bodies keep falling; inputs are dead until the next round.
      this.p1.update({}, this.p2, this);
      this.p2.update({}, this.p1, this);
      if (!frozen) this.phaseTimer -= 1;
      if (this.phaseTimer <= 0) this.advanceAfterRound();
    } else if (this.phase === 'matchover') {
      this.p1.update({}, this.p2, this);
      this.p2.update({}, this.p1, this);
    } else if (this.phase === 'title' || this.phase === 'attract') {
      this.p1.anim += 1;
      this.p2.anim += 1;
    }

    this.easeGhosts();
    this.tickCombos(frozen);
  }

  easeGhosts() {
    for (const fighter of this.fighters) {
      if (fighter.ghost > fighter.hp) fighter.ghost = Math.max(fighter.hp, fighter.ghost - 0.55);
      else fighter.ghost = fighter.hp;
    }
  }

  tickCombos(frozen) {
    if (frozen) return;
    for (const fighter of this.fighters) {
      if (fighter.comboTimer > 0) {
        fighter.comboTimer -= 1;
        if (fighter.comboFlash > 0) fighter.comboFlash -= 1;
        if (fighter.comboTimer === 0) {
          fighter.combo = 0;
          fighter.comboFlash = 0;
        }
      }
    }
  }

  hpLeader() {
    if (this.p1.hp === this.p2.hp) return -1;
    return this.p1.hp > this.p2.hp ? 0 : 1;
  }

  finishRound(winner, kind) {
    if (this.phase !== 'fight') return;
    this.phase = 'roundover';
    this.phaseTimer = ROUND_OVER_FRAMES;
    this.roundWinner = winner;
    if (winner >= 0) this.fighters[winner].score += 1;
    const name = winner >= 0 ? this.fighters[winner].cfg.name : null;
    this.banner = {
      text: kind === 'KO' ? 'K.O.' : 'TIME!',
      sub: winner >= 0 ? `${name} TAKES THE ROUND` : 'ROUND DRAWN',
      timer: 120,
      max: 120,
      delay: kind === 'KO' ? 42 : 0,
      tone: kind === 'KO' ? 'ko' : 'time',
    };
    if (this.audio) {
      if (kind === 'KO') this.audio.ko();
      else this.audio.timeUp();
    }
    if (kind === 'KO') {
      this.slowmo = SLOWMO_FRAMES;
      this.shake = 16;
      this.flash = 0.85;
      const loser = this.fighters[winner === 0 ? 1 : 0];
      for (let i = 0; i < 26; i += 1) {
        this.addSpark(loser.x, loser.y - 70, `#${kind === 'KO' ? 'ffd08a' : 'ffffff'}`, 1.5);
      }
    } else {
      this.slowmo = 20;
    }
    this.hitLog.push({ kind, winner, round: this.round, timer: this.timer });
  }

  advanceAfterRound() {
    const [a, b] = this.fighters;
    if (a.score >= ROUNDS_TO_WIN || b.score >= ROUNDS_TO_WIN) {
      this.matchWinner = a.score > b.score ? 0 : 1;
      this.phase = 'matchover';
      this.banner = null;
      this.announce = null;
      if (this.audio) this.audio.jingle();
      return;
    }
    this.round += 1;
    this.beginRound();
  }

  updateBanner() {
    if (!this.banner) return;
    if (this.banner.delay > 0) {
      this.banner.delay -= 1;
      return;
    }
    this.banner.timer -= 1;
    if (this.banner.timer <= 0) this.banner = null;
  }

  updateAnnounce() {
    if (!this.announce) return;
    this.announce.timer -= 1;
    if (this.announce.timer <= 0) this.announce = null;
  }

  updateEffects() {
    for (const effect of this.effects) {
      effect.life -= 1;
      if (effect.vx !== undefined) {
        effect.x += effect.vx;
        effect.y += effect.vy;
        effect.vy += effect.gravity ?? 0.18;
        effect.vx *= 0.97;
      }
      if (effect.r !== undefined && effect.grow) effect.r += effect.grow;
    }
    this.effects = this.effects.filter((effect) => effect.life > 0);
  }

  addSpark(x, y, color, force = 1) {
    const count = 12 + Math.floor(force * 6);
    for (let i = 0; i < count; i += 1) {
      const angle = range(this.rng, -Math.PI, Math.PI);
      const speed = range(this.rng, 1.4, 6.5) * force;
      this.effects.push({
        type: 'spark',
        x: x + range(this.rng, -6, 6),
        y: y + range(this.rng, -6, 6),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        life: Math.floor(range(this.rng, 12, 24)),
        max: 24,
        size: range(this.rng, 2, 5.5) * Math.min(1.8, force),
        color,
      });
    }
    this.effects.push({ type: 'ring', x, y, r: 8, grow: 3.2 * force, life: 14, max: 14, color });
    this.effects.push({ type: 'flash', x, y, r: 46 * force, life: 8, max: 8, color: '#fff6e0' });
  }

  addDamageNumber(x, y, text, color, crit = false) {
    this.effects.push({
      type: 'damage',
      x,
      y,
      vx: range(this.rng, -0.8, 0.8),
      vy: -2.4,
      gravity: 0.12,
      life: 46,
      max: 46,
      text,
      color,
      crit,
    });
  }

  resolveHits() {
    for (let i = 0; i < 2; i += 1) {
      const attacker = this.fighters[i];
      const defender = this.fighters[1 - i];
      const move = attacker.move;
      if (attacker.state !== 'attack' || !move || attacker.hasHit) continue;
      if (phaseOf(move, attacker.frame) !== 'active') continue;
      if (defender.state === 'ko' || defender.state === 'knockdown' || defender.invuln > 0) continue;
      if (!this.overlaps(attacker, defender, move)) continue;

      attacker.hasHit = true;
      const counter =
        defender.state === 'attack' && defender.move && phaseOf(defender.move, defender.frame) === 'startup';
      this.applyHit(attacker, defender, move, counter);
    }
  }

  overlaps(attacker, defender, move) {
    const dx = defender.x - attacker.x;
    const dir = attacker.facing;
    const ahead = dir > 0 ? dx > -18 : dx < 18;
    if (!ahead) return false;
    const reach = move.range + defender.hurtW * 0.55;
    if (Math.abs(dx) > reach) return false;

    const bodyTop = defender.y - defender.hurtH;
    const bodyBottom = defender.y;

    if (move.aim === 'air') {
      const top = attacker.y - 128;
      const bottom = attacker.y - 6;
      return bodyBottom > top && bodyTop < bottom;
    }
    // A grounded swing passes under a fighter who is high in the air.
    if (defender.airborne && defender.y < GROUND - 34) return false;
    const top = move.aim === 'low' ? attacker.y - 58 : attacker.y - attacker.hurtH * 0.94;
    const bottom = move.aim === 'low' ? attacker.y - 2 : attacker.y - 22;
    return bodyBottom > top && bodyTop < bottom;
  }

  applyHit(attacker, defender, move, counter) {
    const result = defender.receiveHit(move, attacker, { counter });
    const dir = attacker.facing;
    const contactX = attacker.x + dir * Math.min(move.range * 0.82, Math.abs(defender.x - attacker.x) * 0.55 + 26);
    const contactY = defender.y - defender.hurtH * (move.aim === 'low' ? 0.22 : 0.58);

    const hitstop = result.blocked ? 5 : move.hitstop;
    attacker.hitstop = hitstop;
    defender.hitstop = hitstop;

    attacker.addMeter(result.blocked ? 4 : move.meterGain);
    defender.addMeter(result.blocked ? 8 : 7);
    if (this.audio) {
      if (result.blocked) this.audio.block();
      else if (move.heavy || move.special) this.audio.heavy();
      else this.audio.jab();
      if (counter) this.audio.counter();
    }

    if (result.blocked) {
      this.addSpark(contactX, contactY, '#bfefff', 0.9);
      this.addDamageNumber(defender.x, defender.y - defender.hurtH - 18, 'BLOCK', '#9adcff');
      this.shake = Math.max(this.shake, 3);
      this.lastHit = { type: 'block', move: move.id, frame: this.frames };
      return;
    }

    if (counter) {
      this.announce = { text: 'COUNTER!', sub: 'PUNISHED ON STARTUP', timer: 60, max: 60, color: '#ffe27a' };
    }

    const force = move.special ? 2.2 : move.heavy ? 1.4 : move.knockdown ? 1.2 : 1;
    this.addSpark(contactX, contactY, attacker.cfg.colors.spark, force);
    this.addDamageNumber(
      defender.x + range(this.rng, -8, 8),
      defender.y - defender.hurtH - 14,
      `${result.damage}`,
      counter ? '#ffe27a' : '#fff4dc',
      counter || move.special,
    );

    attacker.combo = attacker.combo + 1;
    attacker.comboTimer = 78;
    attacker.comboFlash = 18;

    this.shake = Math.max(this.shake, move.special ? 15 : move.heavy ? 8 : 3);
    if (move.special) this.flash = Math.max(this.flash, 0.5);
    this.lastHit = {
      type: 'hit',
      move: move.id,
      hitstop: move.hitstop,
      counter,
      frame: this.frames,
      attacker: attacker.side,
      defender: defender.side,
    };
    this.hitLog.push({ ...this.lastHit });
    if (this.hitLog.length > 60) this.hitLog.shift();

    if (result.kind === 'ko') {
      this.shake = 20;
      this.flash = 1;
      for (let i = 0; i < 18; i += 1) {
        this.addSpark(defender.x, defender.y - 60, '#ffd08a', 1.8);
      }
    }
  }
}
