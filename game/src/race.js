// Race simulation: eight karts, item boxes, drift boost, bananas, rockets,
// shields, lap timing and live positions. Pure logic with a seeded RNG — no
// canvas, no DOM — so node tests can run whole races headlessly and the
// screenshot scenes can stage exact moments by stepping it deterministically.

import {
  SEG_LEN, MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_MAX, OFFROAD_DECEL,
  CENTRIFUGAL, STEER_RATE, DRIFT_STEER, DRIFT_CHARGE_TIME, TURBO_TIME,
  MINI_TURBO_TIME, BOOST_MULT, SHIELD_TIME, SPIN_TIME, COUNTDOWN,
  RACERS, ITEM_TABLE,
} from './config.js';
import { makeRng, range } from './random.js';
import { clamp } from './track.js';

const GRID_ROWS = 4;          // 2 karts per row, player starts 6th of 8
const PLAYER_GRID = 5;

export class Race {
  constructor(track, seed = 1) {
    this.track = track;
    this.rng = makeRng(seed * 104729 + 17);
    this.laps = track.def.laps;
    this.phase = 'countdown';           // countdown -> racing -> finished
    this.countT = COUNTDOWN;
    this.time = 0;                      // race clock (starts at GO)
    this.rockets = [];
    this.message = null;                // {text, until} centre-screen banner
    track.resetPickups();

    // Grid order: AI shuffled by seed, player slotted 6th so there is a pack
    // ahead to chase and two rivals breathing down your neck.
    const aiOrder = RACERS.slice(1).map((r, i) => i + 1);
    for (let i = aiOrder.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [aiOrder[i], aiOrder[j]] = [aiOrder[j], aiOrder[i]];
    }
    const grid = [...aiOrder.slice(0, PLAYER_GRID), 0, ...aiOrder.slice(PLAYER_GRID)];

    this.karts = grid.map((racerIdx, slot) => {
      const def = RACERS[racerIdx];
      const row = Math.floor(slot / 2);
      const total = -(row * SEG_LEN * 2.2 + SEG_LEN * 1.2);
      return {
        idx: racerIdx, def, name: def.name, isPlayer: racerIdx === 0,
        slot, total, z: track.length + total,
        x: slot % 2 === 0 ? -0.42 : 0.42,
        speed: 0, place: slot + 1,
        lap: 1, lapStart: 0, lapTimes: [], bestLap: null,
        item: null, itemDelay: 0,
        boost: 0, shield: 0, spin: 0, spinAngle: 0,
        drifting: false, driftDir: 0, driftCharge: 0, steerVis: 0,
        finished: false, finishTime: null,
        skillJitter: range(this.rng, -0.012, 0.012),
        linePhase: range(this.rng, 0, Math.PI * 2),
        aiItemAt: range(this.rng, 2, 6),
      };
    });
    this.player = this.karts.find((k) => k.isPlayer);
    this.updatePlaces();
  }

  segmentOf(kart) { return this.track.segmentAt(kart.z); }
  curveAhead(kart, segs = 14) {
    return this.track.segmentAt(kart.z + segs * SEG_LEN).curve;
  }

  updatePlaces() {
    const sorted = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.total - a.total;
    });
    sorted.forEach((kart, i) => { kart.place = i + 1; });
    this.standings = sorted;
  }

  drawItem(place) {
    const table = ITEM_TABLE[clamp(place - 1, 0, 7)];
    let roll = this.rng() * 100;
    for (const [item, weight] of Object.entries(table)) {
      roll -= weight;
      if (roll <= 0) return item;
    }
    return 'turbo';
  }

  useItem(kart, events) {
    if (!kart.item || kart.spin > 0) return;
    const item = kart.item;
    kart.item = null;
    events.push({ type: 'use', kart, item });
    if (item === 'turbo') kart.boost = Math.max(kart.boost, TURBO_TIME);
    else if (item === 'shield') kart.shield = SHIELD_TIME;
    else if (item === 'banana') {
      const seg = this.track.segmentAt(kart.z - SEG_LEN * 2);
      seg.bananas.push({ offset: clamp(kart.x, -0.95, 0.95), owner: kart.idx, age: 0 });
    } else if (item === 'rocket') {
      const ahead = this.karts
        .filter((k) => k !== kart && !k.finished && k.total > kart.total + SEG_LEN)
        .sort((a, b) => a.total - b.total)[0];
      this.rockets.push({
        owner: kart.idx, total: kart.total + SEG_LEN, x: kart.x,
        speed: MAX_SPEED * 1.55, target: ahead ?? null, life: 7,
      });
    }
  }

  spinKart(kart, events, cause) {
    if (kart.shield > 0) {
      kart.shield = 0;
      events.push({ type: 'shieldBlock', kart, cause });
      return false;
    }
    kart.spin = SPIN_TIME;
    kart.boost = 0;
    kart.drifting = false;
    kart.driftCharge = 0;
    events.push({ type: 'spin', kart, cause });
    return true;
  }

  /** Advance one fixed step. input: {left,right,up,down,drift,item} for the player. */
  step(dt, input = {}) {
    const events = [];
    if (this.phase === 'countdown') {
      const before = Math.ceil(this.countT);
      this.countT -= dt;
      const after = Math.ceil(this.countT);
      if (after !== before && after >= 1) events.push({ type: 'beep', n: after });
      if (this.countT <= 0) {
        this.phase = 'racing';
        events.push({ type: 'go' });
        this.say('GO!', 0.9);
      }
      // Karts can rev and shuffle on the grid, but not launch early.
      for (const kart of this.karts) kart.steerVis = 0;
      return events;
    }
    if (this.phase === 'racing') this.time += dt;

    for (const kart of this.karts) {
      if (kart.finished && !kart.isPlayer) { this.cruiseAi(kart, dt); continue; }
      if (kart.isPlayer) this.stepPlayer(kart, dt, input, events);
      else this.stepAi(kart, dt, events);
      this.moveKart(kart, dt, events);
    }
    this.stepRockets(dt, events);
    this.collide(events);
    this.updatePlaces();
    return events;
  }

  say(text, seconds = 1.6) {
    this.message = { text, until: this.time + seconds };
  }

  stepPlayer(kart, dt, input, events) {
    const speedPct = kart.speed / MAX_SPEED;
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    kart.steerVis = steer;

    // Drift: hold Shift while steering at speed. Charge builds; releasing a
    // full charge fires a mini-turbo. Drifting also grips against the curve.
    const wantDrift = input.drift && steer !== 0 && speedPct > 0.42 && kart.spin <= 0;
    if (wantDrift && !kart.drifting) {
      kart.drifting = true;
      kart.driftDir = steer;
      kart.driftCharge = 0;
      events.push({ type: 'driftStart', kart });
    }
    if (kart.drifting) {
      if (!input.drift || speedPct < 0.3 || kart.spin > 0) {
        if (kart.driftCharge >= DRIFT_CHARGE_TIME) {
          kart.boost = Math.max(kart.boost, MINI_TURBO_TIME);
          events.push({ type: 'miniTurbo', kart });
        }
        kart.drifting = false;
        kart.driftCharge = 0;
      } else {
        kart.driftCharge = Math.min(kart.driftCharge + dt, DRIFT_CHARGE_TIME * 1.4);
        if (steer !== 0) kart.driftDir = steer;
      }
    }

    const rate = kart.drifting ? DRIFT_STEER : STEER_RATE;
    kart.x += steer * rate * dt * (0.3 + 0.7 * Math.min(1, speedPct));
    const seg = this.segmentOf(kart);
    const grip = kart.drifting ? 0.45 : 1;
    kart.x -= seg.curve * CENTRIFUGAL * speedPct * speedPct * STEER_RATE * grip * dt;

    if (input.item) this.useItem(kart, events);
    this.throttle(kart, dt, input.up, input.down, events);
  }

  stepAi(kart, dt, events) {
    const speedPct = kart.speed / MAX_SPEED;
    const curve = this.curveAhead(kart, 16);
    const seg = this.segmentOf(kart);

    // Racing line: hug the inside of the coming curve, wander a little,
    // dodge bananas and slower karts directly ahead.
    let targetX = clamp(-Math.sign(curve) * Math.min(0.62, Math.abs(curve) * 0.14)
      + Math.sin(this.time * 0.35 + kart.linePhase) * 0.22, -0.8, 0.8);
    for (const banana of seg.bananas) {
      if (Math.abs(kart.x - banana.offset) < 0.45) targetX = banana.offset + (kart.x < banana.offset ? -0.7 : 0.7);
    }
    for (const other of this.karts) {
      if (other === kart) continue;
      const gap = other.total - kart.total;
      if (gap > 0 && gap < SEG_LEN * 3 && Math.abs(other.x - kart.x) < 0.5) {
        targetX = clamp(other.x + (kart.x <= other.x ? -0.75 : 0.75), -0.85, 0.85);
      }
    }
    const dx = clamp(targetX - kart.x, -1, 1);
    kart.steerVis = dx;
    kart.drifting = Math.abs(curve) >= 3.4 && speedPct > 0.55 && kart.spin <= 0;
    kart.driftDir = Math.sign(curve) || 1;
    kart.x += dx * STEER_RATE * 0.82 * dt * (0.3 + 0.7 * Math.min(1, speedPct));
    kart.x -= seg.curve * CENTRIFUGAL * speedPct * speedPct * STEER_RATE * (kart.drifting ? 0.5 : 0.92) * dt;

    // Target speed: skill, curve caution, and a gentle rubber band so the
    // pack stays a pack (leaders ease off a touch, trailers find pace).
    const gapToPlayer = this.player.total - kart.total;
    const rubber = clamp(1 + gapToPlayer / (this.track.length * 1.6), 0.94, 1.055);
    const curveLimit = clamp(1.18 - Math.abs(curve) * 0.085, 0.52, 1);
    let target = MAX_SPEED * (kart.def.skill + kart.skillJitter) * rubber * curveLimit;
    if (kart.boost > 0) target = MAX_SPEED * BOOST_MULT;
    if (kart.spin > 0) target = 0;
    const rate = kart.speed < target ? ACCEL * 0.92 : BRAKE * 0.55;
    kart.speed = clamp(kart.speed + Math.sign(target - kart.speed) * Math.abs(rate) * dt, 0, MAX_SPEED * BOOST_MULT);
    if (Math.abs(kart.x) > 1 && kart.boost <= 0) kart.speed = Math.min(kart.speed, OFFROAD_MAX);

    // AI item use: after a think delay, sooner when aggressive or threatened.
    if (kart.item) {
      kart.aiItemAt -= dt * (0.5 + kart.def.aggression);
      const threatened = this.karts.some((k) => k !== kart && kart.total - k.total > 0 && kart.total - k.total < SEG_LEN * 4);
      if (kart.aiItemAt <= 0 || (kart.item === 'banana' && threatened && this.rng() < 0.02)) {
        this.useItem(kart, events);
        kart.aiItemAt = range(this.rng, 2.5, 6);
      }
    }
  }

  cruiseAi(kart, dt) { // finished AI keep rolling past the line for the podium scene
    kart.speed = Math.max(MAX_SPEED * 0.4, kart.speed - DECEL * -dt * 0.4);
    kart.total += kart.speed * dt;
    kart.z = ((kart.total % this.track.length) + this.track.length) % this.track.length;
  }

  throttle(kart, dt, up, down, events) {
    const offroad = Math.abs(kart.x) > 1;
    const top = kart.boost > 0 ? MAX_SPEED * BOOST_MULT : MAX_SPEED;
    if (kart.spin > 0) {
      kart.speed = Math.max(0, kart.speed + BRAKE * 0.7 * dt);
    } else if (up) {
      kart.speed += ACCEL * (kart.boost > 0 ? 1.7 : 1) * dt;
    } else if (down) {
      kart.speed += BRAKE * dt;
    } else {
      kart.speed += DECEL * dt;
    }
    if (offroad && kart.boost <= 0) {
      if (kart.speed > OFFROAD_MAX) kart.speed += OFFROAD_DECEL * dt;
      if (kart.isPlayer && kart.speed > MAX_SPEED * 0.2) events.push({ type: 'offroad', kart });
    }
    kart.speed = clamp(kart.speed, 0, top);
    if (kart.boost <= 0 && kart.speed > MAX_SPEED) {
      kart.speed = Math.max(MAX_SPEED, kart.speed - MAX_SPEED * 0.55 * dt);
    }
  }

  moveKart(kart, dt, events) {
    kart.boost = Math.max(0, kart.boost - dt);
    kart.shield = Math.max(0, kart.shield - dt);
    if (kart.spin > 0) {
      kart.spin -= dt;
      kart.spinAngle += dt * Math.PI * 5;
      if (kart.spin <= 0) kart.spinAngle = 0;
    }
    // Barrier bounce at the very edge of the verge.
    if (Math.abs(kart.x) > 2.45) {
      kart.x = Math.sign(kart.x) * 2.45;
      if (kart.speed > MAX_SPEED * 0.35) {
        kart.speed *= 0.55;
        events.push({ type: 'wall', kart });
      }
    }

    const prevTotal = kart.total;
    kart.total += kart.speed * dt;
    kart.z = ((kart.total % this.track.length) + this.track.length) % this.track.length;

    // Lap / finish crossings.
    const lapLine = (kart.lap) * this.track.length;
    if (!kart.finished && prevTotal < lapLine && kart.total >= lapLine) {
      const lapTime = this.time - kart.lapStart;
      kart.lapTimes.push(lapTime);
      if (kart.bestLap === null || lapTime < kart.bestLap) kart.bestLap = lapTime;
      kart.lapStart = this.time;
      if (kart.lap >= this.laps) {
        kart.finished = true;
        kart.finishTime = this.time;
        events.push({ type: 'finish', kart });
        if (kart.isPlayer) {
          this.phase = 'finished';
          this.updatePlaces();
          events.push({ type: 'playerFinished', place: kart.place });
        }
      } else {
        kart.lap += 1;
        events.push({ type: 'lap', kart, lap: kart.lap });
        if (kart.isPlayer) {
          this.say(kart.lap === this.laps ? 'FINAL LAP!' : `LAP ${kart.lap} / ${this.laps}`, 1.8);
        }
      }
    }

    // Pickups on the segment under the kart.
    const seg = this.segmentOf(kart);
    for (const box of seg.boxes) {
      if (box.taken) {
        box.respawn -= dt;
        if (box.respawn <= 0) box.taken = false;
        continue;
      }
      if (!kart.item && Math.abs(kart.x - box.offset) < 0.36 && kart.speed > 400) {
        box.taken = true;
        box.respawn = 9;
        kart.item = this.drawItem(kart.place);
        kart.aiItemAt = range(this.rng, 1.6, 5);
        events.push({ type: 'pickup', kart, item: kart.item });
      }
    }
    for (const pad of seg.pads) {
      if (Math.abs(kart.x - pad.offset) < 0.42 && kart.speed > MAX_SPEED * 0.3 && kart.boost < 0.65) {
        kart.boost = Math.max(kart.boost, 0.75);
        events.push({ type: 'pad', kart });
      }
    }
    for (let i = seg.bananas.length - 1; i >= 0; i--) {
      const banana = seg.bananas[i];
      banana.age += dt;
      if (banana.owner === kart.idx && banana.age < 1.2) continue;
      if (Math.abs(kart.x - banana.offset) < 0.3 && kart.speed > 600) {
        seg.bananas.splice(i, 1);
        this.spinKart(kart, events, 'banana');
      }
    }
  }

  stepRockets(dt, events) {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const rocket = this.rockets[i];
      rocket.life -= dt;
      rocket.total += rocket.speed * dt;
      if (rocket.target && !rocket.target.finished) {
        rocket.x += clamp(rocket.target.x - rocket.x, -2.6 * dt, 2.6 * dt);
        if (rocket.total >= rocket.target.total - SEG_LEN * 0.4) {
          this.spinKart(rocket.target, events, 'rocket');
          events.push({ type: 'rocketHit', kart: rocket.target });
          this.rockets.splice(i, 1);
          continue;
        }
      }
      if (rocket.life <= 0) this.rockets.splice(i, 1);
    }
  }

  collide(events) {
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i], b = this.karts[j];
        if (Math.abs(a.total - b.total) > SEG_LEN * 0.85) continue;
        const dx = b.x - a.x;
        if (Math.abs(dx) > 0.44) continue;
        const push = (0.44 - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
        a.x -= push; b.x += push;
        const slower = a.speed < b.speed ? a : b;
        const faster = slower === a ? b : a;
        if (faster.speed - slower.speed > 900) {
          faster.speed = slower.speed + (faster.speed - slower.speed) * 0.35;
          if (a.isPlayer || b.isPlayer) events.push({ type: 'bump', kart: a.isPlayer ? a : b });
        }
      }
    }
  }

  /** Final order for the podium: finishers by time, the rest by progress. */
  results() {
    this.updatePlaces();
    return this.standings.map((kart) => ({
      place: kart.place, name: kart.name, isPlayer: kart.isPlayer,
      finishTime: kart.finishTime, bestLap: kart.bestLap,
    }));
  }
}

export { GRID_ROWS };
