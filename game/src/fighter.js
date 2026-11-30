// One fighter: body physics, the move state machine, the input buffer and hit reaction.
// The arena rules (who wins a round, what a hit is worth) live in world.js; this file only
// knows about its own body. Frames are 60 Hz integers so startup/recovery stay honest.

import { GROUND, GRAVITY, RING_LEFT, RING_RIGHT, FIGHTERS, METER_COST, MAX_METER } from './config.js';
import { getMove, phaseOf } from './moves.js';

const BUFFER_FRAMES = 6;
const FRICTION_GROUND = 0.82;
const FRICTION_AIR = 0.985;

export class Fighter {
  constructor(key, side) {
    this.key = key;
    this.side = side;
    this.cfg = FIGHTERS[key];
    this.maxHp = this.cfg.hp;
    this.score = 0;
    this.meter = 0;
    this.resetRound(RING_LEFT + 200, 1);
    this.hp = this.maxHp;
    this.ghost = this.maxHp;
    this.combo = 0;
    this.comboTimer = 0;
  }

  resetMatch() {
    this.score = 0;
    this.meter = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.comboFlash = 0;
  }

  resetRound(x, facing) {
    this.x = x;
    this.y = GROUND;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    this.ghost = this.maxHp;
    this.state = 'idle';
    this.move = null;
    this.frame = 0;
    this.hasHit = false;
    this.airborne = false;
    this.hitstop = 0;
    this.stun = 0;
    this.kdTimer = 0;
    this.invuln = 0;
    this.dashTimer = 0;
    this.dashDir = facing;
    this.buffer = [];
    this.anim = Math.random() * 60;
    this.blockFlash = 0;
    this.walkPhase = 0;
    this.landSquash = 0;
    this.koLaunch = 0;
    this.combo = 0;
    this.comboTimer = 0;
  }

  get grounded() {
    return !this.airborne;
  }

  /** The drawn body is scaled up from the authored skeleton; the hitbox follows it. */
  get hurtW() {
    return this.cfg.bodyW * this.cfg.art;
  }

  get hurtH() {
    return this.cfg.bodyH * this.cfg.art;
  }

  get hurtbox() {
    const w = this.hurtW;
    const h = this.hurtH;
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }

  get meterFull() {
    return this.meter >= MAX_METER;
  }

  addMeter(amount) {
    this.meter = Math.max(0, Math.min(MAX_METER, this.meter + amount));
  }

  /** Push an attack input into the six-frame buffer (newest at the back). */
  pushBuffer(id) {
    if (this.buffer.length >= 3) this.buffer.shift();
    this.buffer.push({ id, age: 0 });
  }

  canAct() {
    if (this.hitstop > 0) return false;
    return this.state === 'idle' || this.state === 'walk' || this.state === 'block' || this.state === 'dash';
  }

  /** Begin a move, consuming the buffered entry and (for a burst) the meter. */
  startMove(id, audio) {
    if (id === 'special' && this.meter < METER_COST) return false;
    if (id === 'special') this.meter -= METER_COST;
    this.state = 'attack';
    this.move = getMove(this.key, id);
    this.frame = 0;
    this.hasHit = false;
    this.walkPhase = 0;
    if (audio) audio.whiff();
    return true;
  }

  update(pad, opp, world) {
    // Inputs land in the buffer even during freeze frames, so a press during someone else's
    // hitstop is not swallowed.
    if (pad.jab) this.pushBuffer(this.airborne ? 'air' : 'jab');
    if (pad.heavy) this.pushBuffer(this.airborne ? 'air' : 'heavy');
    if (pad.sweep) this.pushBuffer(this.airborne ? 'air' : 'sweep');
    if (pad.special) this.pushBuffer('special');

    if (this.blockFlash > 0) this.blockFlash -= 1;
    if (this.landSquash > 0) this.landSquash -= 1;

    if (this.hitstop > 0) {
      this.hitstop -= 1;
      return;
    }

    // The buffer only runs down while the body could take a new move. A press made during a
    // move's recovery waits for that recovery to end instead of expiring inside it — otherwise
    // the "buffered, not dropped" rule is only true for moves shorter than the window.
    const locked =
      this.state === 'attack' || this.state === 'hitstun' || this.state === 'knockdown' || this.state === 'ko';
    if (!locked) {
      for (const entry of this.buffer) entry.age += 1;
      this.buffer = this.buffer.filter((entry) => entry.age <= BUFFER_FRAMES);
    }

    this.anim += 1;
    if (this.invuln > 0) this.invuln -= 1;

    // Face the opponent whenever the body is free to turn.
    if (this.grounded && this.canAct() && this.state !== 'dash' && opp) {
      this.facing = opp.x >= this.x ? 1 : -1;
    }

    if (this.state === 'ko') {
      this.stepPhysics();
      return;
    }

    if (this.state === 'hitstun') {
      this.stun -= 1;
      this.vx *= FRICTION_GROUND;
      this.stepPhysics();
      if (this.stun <= 0 && this.grounded) {
        this.state = pad.block ? 'block' : 'idle';
      }
      return;
    }

    if (this.state === 'knockdown') {
      this.stepPhysics();
      if (this.airborne) return;
      this.kdTimer -= 1;
      if (this.kdTimer <= 0) {
        this.state = 'idle';
        this.invuln = 18;
      }
      return;
    }

    if (this.state === 'attack') {
      this.stepAttack(audioSafe(world), opp);
      this.stepPhysics();
      return;
    }

    if (this.state === 'dash') {
      this.dashTimer -= 1;
      this.x += this.dashDir * this.cfg.dash;
      this.vx = 0;
      if (this.dashTimer <= 0) this.state = 'idle';
      this.tryStartFromBuffer(world);
      this.stepPhysics(true);
      return;
    }

    if (this.state === 'jump') {
      this.tryStartFromBuffer(world);
      if (this.state === 'attack') {
        this.stepPhysics();
        return;
      }
      this.x += (pad.right ? 1 : 0) * this.cfg.speed * 0.72 - (pad.left ? 1 : 0) * this.cfg.speed * 0.72;
      this.stepPhysics();
      return;
    }

    // Grounded, free body: dash, jump, block, walk or stand.
    if (this.state === 'block' && !pad.block) this.state = 'idle';

    if (pad.dashLeft || pad.dashRight) {
      this.dashDir = pad.dashLeft ? -1 : 1;
      this.dashTimer = this.cfg.dashFrames;
      this.state = 'dash';
      if (world?.audio) world.audio.whiff();
      this.tryStartFromBuffer(world);
      return;
    }

    if (pad.jump) {
      this.airborne = true;
      this.vy = -this.cfg.jump;
      this.state = 'jump';
      this.landSquash = 0;
      if (world?.audio) world.audio.jump();
      this.stepPhysics();
      return;
    }

    if (pad.block) {
      this.state = 'block';
      this.tryStartFromBuffer(world);
      return;
    }

    const dir = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
    if (dir !== 0) {
      const forward = dir === this.facing ? 1 : 0.88;
      this.x += dir * this.cfg.speed * forward;
      this.state = 'walk';
      this.walkPhase += 0.22;
    } else if (this.state === 'walk') {
      this.state = 'idle';
    }

    this.tryStartFromBuffer(world);
  }

  tryStartFromBuffer(world) {
    if (!this.canAct() && this.state !== 'jump') return;
    if (!this.buffer.length) return;
    const entry = this.buffer[0];
    let id = entry.id;
    if (this.airborne) {
      if (id === 'special') return;
      id = 'air';
    }
    if (id === 'special' && this.meter < METER_COST) {
      this.buffer.shift();
      return;
    }
    if (this.startMove(id, world?.audio)) this.buffer.shift();
  }

  stepAttack(audio, opp) {
    const move = this.move;
    if (!move) {
      this.state = 'idle';
      return;
    }
    const wasPhase = phaseOf(move, this.frame);
    this.frame += 1;
    const phase = phaseOf(move, this.frame);

    if (move.special && wasPhase === 'startup' && phase === 'active') {
      this.vx = this.facing * (move.lunge ?? 6);
      if (audio) audio.whiff();
    }

    if (phase === 'done') {
      this.state = this.airborne ? 'jump' : 'idle';
      this.move = null;
      this.frame = 0;
      this.vx *= 0.5;
      if (this.airborne) this.state = 'jump';
    }
  }

  stepPhysics(dash = false) {
    if (this.airborne) {
      this.vy += GRAVITY;
      this.y += this.vy;
      this.x += this.vx;
      this.vx *= FRICTION_AIR;
      if (this.y >= GROUND) {
        this.y = GROUND;
        this.vy = 0;
        this.airborne = false;
        if (this.state === 'ko') {
          this.state = 'ko';
        } else if (this.state === 'knockdown') {
          this.airborne = false;
          this.landSquash = 8;
        } else {
          if (this.state === 'attack' || this.state === 'jump') this.state = 'idle';
          this.move = null;
          this.landSquash = 8;
        }
      }
    } else if (!dash) {
      this.x += this.vx;
      this.vx *= FRICTION_GROUND;
      if (Math.abs(this.vx) < 0.05) this.vx = 0;
    }
    if (this.x < RING_LEFT) {
      this.x = RING_LEFT;
      if (Math.abs(this.vx) > 6) this.vx *= -0.25;
      else this.vx = 0;
    }
    if (this.x > RING_RIGHT) {
      this.x = RING_RIGHT;
      if (Math.abs(this.vx) > 6) this.vx *= -0.25;
      else this.vx = 0;
    }
  }

  nearWall() {
    return this.x < RING_LEFT + 90 || this.x > RING_RIGHT - 90;
  }

  /** Take a hit. Returns what happened so the arena can announce it. */
  receiveHit(move, attacker, { counter = false } = {}) {
    const dir = attacker.facing;
    let damage = move.damage * (counter ? 1.35 : 1);
    const blocked = this.state === 'block' && this.facing === -dir;
    const percent = Math.round((damage / this.maxHp) * 100) / 100;

    if (blocked) {
      const chip = Math.max(1, Math.round(damage * 0.18));
      this.hp = Math.max(0, this.hp - chip);
      this.vx = dir * 1.6;
      this.blockFlash = 10;
      return { blocked: true, damage: chip, counter: false, percent, winner: null };
    }

    const wallSplat = !!(move.wallSplat && this.nearWall());
    if (wallSplat) damage *= 1.25;
    const dealt = Math.max(1, Math.round(damage));
    this.hp = Math.max(0, this.hp - dealt);
    this.state = 'hitstun';
    this.stun = move.hitstun;
    this.vx = dir * move.knockback * (counter ? 1.2 : 1);
    this.move = null;
    this.frame = 0;
    // Inputs pressed before the hit do not queue a swing out of hitstun; the buffer is for
    // your own recovery, not for mashing through someone else's offence.
    this.buffer = [];

    let kind = 'hit';
    if (this.hp <= 0) {
      this.state = 'ko';
      this.airborne = true;
      this.vy = -8.6;
      this.vx = dir * 6;
      this.koLaunch = 1;
      kind = 'ko';
    } else if (move.knockdown) {
      this.state = 'knockdown';
      this.airborne = true;
      this.vy = -5.4;
      this.vx = dir * 4;
      this.kdTimer = 46;
      kind = 'knockdown';
    } else if (move.special) {
      this.state = 'knockdown';
      this.airborne = true;
      this.vy = wallSplat ? -9.5 : -7.4;
      this.vx = dir * (wallSplat ? 9 : 6.2);
      this.kdTimer = 52;
      kind = 'splat';
    }

    return { blocked: false, damage: dealt, counter, kind, wallSplat, percent: Math.round((dealt / this.maxHp) * 100) };
  }
}

function audioSafe(world) {
  return world?.audio ?? null;
}
