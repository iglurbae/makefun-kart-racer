// Harborlight Grand Prix — boot, screen flow (title -> countdown -> race ->
// podium), fixed-step loop, particles, event toasts/sound, and the
// deterministic ?shot=cover|drift|items|podium scenes used for screenshots.
// Each shot stages a real race state (positions, items, lap, clock) and lets
// the game's own renderer draw it, so the same seed gives the same frame.

import { FIELD, STEP, TRACKS, ITEMS, MAX_SPEED, SEG_LEN, FONT, BEST_KEY } from './config.js';
import { buildTrack, clamp } from './track.js';
import { Race } from './race.js';
import { renderRace, drawTitle, drawPodium, drawHelp, ordinal } from './render.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shot = params.get('shot');

const input = new Input(canvas);
const sound = new Sound();

let screen = 'title';            // title | race | podium
let selectedTrack = 0;
let track = buildTrack(TRACKS[0], seed);
let race = new Race(track, seed);
let paused = false;
let help = false;
let finishTimer = 0;
let announced = '';

const view = {
  time: 0, skyX: 0, particles: [], toast: null,
  touch: false, touchState: input.touchState, hideHud: false,
};

function fitCanvas() {
  const scale = Math.min(innerWidth / FIELD.width, innerHeight / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

function newRace(trackIdx) {
  selectedTrack = trackIdx;
  track = buildTrack(TRACKS[trackIdx], seed);
  race = new Race(track, seed);
  view.particles.length = 0;
  view.toast = null;
  finishTimer = 0;
  paused = false;
}

function toast(text, seconds = 2.2) {
  view.toast = { text, until: view.time + seconds };
}

function spawnParticles(kind, x, y, n, rng = Math.random) {
  const confettiCols = ['#e63946', '#ffd60a', '#2ec4b6', '#ff70a6', '#4361ee', '#ff9770'];
  for (let i = 0; i < n; i++) {
    if (kind === 'smoke') {
      view.particles.push({
        x: x + (rng() - 0.5) * 190, y: y + (rng() - 0.5) * 26,
        vx: (rng() - 0.5) * 130 - 60, vy: -30 - rng() * 70,
        size: 13 + rng() * 22, life: 0.55 + rng() * 0.5, maxLife: 1,
        color: '#f1f3f5', alpha: 0.5, grow: true,
      });
    } else if (kind === 'spark') {
      view.particles.push({
        x, y, vx: (rng() - 0.5) * 420, vy: (rng() - 0.7) * 420,
        size: 3 + rng() * 5, life: 0.4 + rng() * 0.4, maxLife: 0.8,
        color: confettiCols[i % confettiCols.length], alpha: 1,
      });
    } else if (kind === 'confetti') {
      view.particles.push({
        x: rng() * FIELD.width, y: -30 - rng() * 260,
        vx: (rng() - 0.5) * 60, vy: 90 + rng() * 130,
        size: 9 + rng() * 9, life: 3.4 + rng() * 2, maxLife: 5,
        color: confettiCols[i % confettiCols.length], alpha: 1,
        shape: 'rect', rot: rng() * Math.PI, vr: (rng() - 0.5) * 9,
      });
    } else if (kind === 'stars') {
      const a = (i / n) * Math.PI * 2;
      view.particles.push({
        x: x + Math.cos(a) * 90, y: y + Math.sin(a) * 26,
        vx: Math.cos(a) * 60, vy: -40, size: 6, life: 0.7, maxLife: 0.7,
        color: '#ffd60a', alpha: 1,
      });
    }
  }
}

function stepParticles(dt) {
  for (let i = view.particles.length - 1; i >= 0; i--) {
    const p = view.particles[i];
    p.life -= dt;
    if (p.life <= 0) { view.particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.shape === 'rect') { p.rot += p.vr * dt; p.vx += Math.sin(view.time * 3 + p.rot) * 22 * dt; }
  }
}

function handleEvents(events) {
  for (const ev of events) {
    const mine = ev.kart?.isPlayer;
    switch (ev.type) {
      case 'beep': sound.beep(false); break;
      case 'go': sound.beep(true); break;
      case 'pickup':
        if (mine) {
          sound.pickup();
          toast(`Got ${ITEMS[ev.item].label}! ${ITEMS[ev.item].blurb} — SPACE to use`);
          spawnParticles('spark', FIELD.width / 2, FIELD.height - 74, 16);
        }
        break;
      case 'use':
        if (mine) {
          if (ev.item === 'turbo') sound.boost();
          else if (ev.item === 'rocket') { sound.rocket(); toast('Rocket away!'); }
          else if (ev.item === 'banana') { sound.banana(); toast('Banana dropped behind you'); }
          else if (ev.item === 'shield') { sound.shield(); toast('Shield up — 7 seconds'); }
        }
        break;
      case 'miniTurbo': if (mine) { sound.boost(); toast('Mini-turbo!'); } break;
      case 'pad': if (mine) sound.boost(); break;
      case 'spin':
        if (mine) { sound.spin(); toast(ev.cause === 'rocket' ? 'Rocket hit! You spin out!' : 'Banana peel! You spin out!'); spawnParticles('stars', FIELD.width / 2, FIELD.height - 190, 8); }
        else toast(`${ev.kart.name} spins out!`);
        break;
      case 'shieldBlock':
        if (mine) { sound.shield(); toast('Shield blocked it!'); }
        break;
      case 'rocketHit': if (!ev.kart.isPlayer) toast(`Rocket smacked ${ev.kart.name}!`); break;
      case 'bump': sound.bump(); break;
      case 'wall': if (mine) sound.bump(); break;
      case 'lap':
        if (mine) {
          sound.lap(ev.lap === race.laps);
          const best = race.player.bestLap;
          if (best) {
            try {
              const key = `${BEST_KEY}.${track.def.id}`;
              const prev = Number(localStorage.getItem(key) ?? 0);
              if (!prev || best < prev) localStorage.setItem(key, String(best));
            } catch { /* storage unavailable: best lap still shows this race */ }
          }
        }
        break;
      case 'playerFinished':
        sound.fanfare(ev.place === 1);
        finishTimer = 2.4;
        break;
      default: break;
    }
  }
}

function autopilotInput() {
  const player = race.player;
  const curve = race.curveAhead(player, 18);
  const targetX = clamp(-Math.sign(curve) * Math.min(0.6, Math.abs(curve) * 0.13), -0.75, 0.75);
  return {
    up: true, down: false, drift: Math.abs(curve) >= 3.6 && player.speed > MAX_SPEED * 0.55,
    left: player.x > targetX + 0.08, right: player.x < targetX - 0.08, item: false,
  };
}

// --- screenshot staging ---------------------------------------------------------
function placePack(playerTotal, offsets) {
  const rivals = race.karts.filter((k) => !k.isPlayer);
  race.player.total = playerTotal;
  race.player.z = ((playerTotal % track.length) + track.length) % track.length;
  rivals.forEach((kart, i) => {
    const [dTotal, x] = offsets[i];
    kart.total = playerTotal + dTotal;
    kart.z = ((kart.total % track.length) + track.length) % track.length;
    kart.x = x;
    kart.speed = MAX_SPEED * (0.86 + (i % 3) * 0.035);
  });
  race.updatePlaces();
}

function stageShot(name) {
  const rng = makeRng(seed * 31 + 7);
  if (name === 'podium') {
    newRace(0);
    race.phase = 'finished';
    race.time = 57.6;
    const order = [race.player, ...race.karts.filter((k) => !k.isPlayer)];
    order.forEach((kart, i) => {
      kart.finished = i < 5;
      kart.finishTime = i < 5 ? 57.6 + i * 1.8 : null;
      kart.total = race.laps * track.length - i * SEG_LEN * 9;
      kart.bestLap = 18.7 + i * 0.5;
      kart.lap = race.laps;
    });
    race.player.bestLap = 18.7;
    race.updatePlaces();
    screen = 'podium';
    view.time = 4.2;
    spawnParticles('confetti', 0, 0, 150, rng);
    for (const p of view.particles) { p.y = rng() * 560; p.life = p.maxLife = 4; }
    return;
  }

  const trackIdx = name === 'items' ? 2 : 0;
  newRace(trackIdx);
  race.phase = 'racing';

  if (name === 'cover') {
    // Lap 2, mid-pack on the festival straight, item boxes ahead, rocket ready.
    const row = track.segments.findIndex((s, i) => i > 40 && s.boxes.length === 3);
    const playerTotal = track.length + (row - 15) * SEG_LEN;
    placePack(playerTotal, [
      [SEG_LEN * 3.2, -0.55], [SEG_LEN * 6, 0.4], [SEG_LEN * 10.5, -0.1],
      [SEG_LEN * 4.6, 0.62], [-SEG_LEN * 4, -0.45], [-SEG_LEN * 8, 0.4], [SEG_LEN * 16, 0.15],
    ]);
    Object.assign(race.player, { x: 0.08, speed: MAX_SPEED * 0.93, lap: 2, item: 'rocket', bestLap: 19.4 });
    race.time = 24.6;
    view.time = 24.6;
  } else if (name === 'drift') {
    // Deep in a harbour curve, drift bar nearly full, smoke pouring off.
    const curveSeg = track.segments.findIndex((s, i) => i > 60 && s.curve >= 3.4);
    const playerTotal = track.length + (curveSeg - 6) * SEG_LEN;
    placePack(playerTotal, [
      [SEG_LEN * 4, 0.5], [SEG_LEN * 8.5, -0.4], [SEG_LEN * 13, 0.1],
      [-SEG_LEN * 3.4, 0.55], [-SEG_LEN * 7, -0.5], [SEG_LEN * 19, -0.2], [-SEG_LEN * 12, 0.3],
    ]);
    Object.assign(race.player, {
      x: -0.28, speed: MAX_SPEED * 0.9, lap: 2, item: 'turbo', bestLap: 18.9,
      drifting: true, driftDir: 1, driftCharge: 1.02, steerVis: 1,
    });
    race.time = 33.1;
    view.time = 33.1;
    toast('Drift charged — release SHIFT for a mini-turbo!', 99);
    view.toast.until = 1e9;
    for (let i = 0; i < 26; i++) {
      spawnParticles('smoke', FIELD.width / 2 - 40 - i * 9, FIELD.height - 66 - (i % 5) * 7, 1, rng);
    }
    for (const p of view.particles) { p.life = p.maxLife; }
  } else if (name === 'items') {
    // Neon Pier, final lap: shield up, rocket in flight, banana on the road.
    const straight = track.segments.findIndex((s, i) => i > 90 && Math.abs(s.curve) < 1.2 && s.boxes.length === 3);
    const playerTotal = track.length * 2 + (straight - 17) * SEG_LEN;
    placePack(playerTotal, [
      [SEG_LEN * 7, 0.25], [SEG_LEN * 12, -0.45], [SEG_LEN * 3.4, 0.6],
      [-SEG_LEN * 4.5, -0.4], [-SEG_LEN * 9, 0.45], [SEG_LEN * 18, 0.05], [-SEG_LEN * 14, -0.2],
    ]);
    Object.assign(race.player, {
      x: -0.12, speed: MAX_SPEED * 0.97, lap: 3, item: 'banana', bestLap: 20.1, shield: 5.2, boost: 0.9,
    });
    const target = race.standings.find((k) => !k.isPlayer && k.total > race.player.total);
    race.rockets.push({
      owner: 0, total: race.player.total + SEG_LEN * 4.6, x: 0.05,
      speed: MAX_SPEED * 1.55, target, life: 6,
    });
    const bananaSeg = track.segmentAt(race.player.z + SEG_LEN * 9);
    bananaSeg.bananas.push({ offset: -0.35, owner: 3, age: 3 });
    race.time = 47.8;
    view.time = 47.8;
    race.say('FINAL LAP!', 99);
    race.message.until = 1e9;
    spawnParticles('spark', FIELD.width / 2 - 120, FIELD.height - 90, 14, rng);
    for (const p of view.particles) { p.life = p.maxLife; }
  } else {
    screen = 'title';
    view.time = 2.5;
  }
  screen = name === 'podium' ? 'podium' : 'race';
  race.updatePlaces();
}

function drawCoverBanner() {
  const grad = g.createLinearGradient(0, 84, 0, 216);
  grad.addColorStop(0, 'rgba(6,45,72,0)');
  grad.addColorStop(0.25, 'rgba(6,45,72,0.72)');
  grad.addColorStop(0.8, 'rgba(6,45,72,0.72)');
  grad.addColorStop(1, 'rgba(6,45,72,0)');
  g.fillStyle = grad;
  g.fillRect(230, 84, FIELD.width - 460, 132);
  g.font = `bold 57px ${FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(10,35,55,0.6)';
  g.fillText('HARBORLIGHT GRAND PRIX', FIELD.width / 2 + 3, 134);
  g.fillStyle = '#ffd60a';
  g.fillText('HARBORLIGHT GRAND PRIX', FIELD.width / 2, 130);
  const chips = ['8 RACERS', '3 LAPS × 3 TRACKS', 'DRIFT TURBO', 'ROCKETS · BANANAS · SHIELDS'];
  g.font = `bold 17px ${FONT}`;
  const widths = chips.map((c) => g.measureText(c).width + 30);
  let cx = FIELD.width / 2 - widths.reduce((a, b) => a + b + 10, -10) / 2;
  chips.forEach((chip, i) => {
    g.beginPath(); g.roundRect(cx, 168, widths[i], 32, 16);
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.fill();
    g.fillStyle = '#07507a';
    g.fillText(chip, cx + widths[i] / 2, 185);
    cx += widths[i] + 10;
  });
}

// --- main loop ------------------------------------------------------------------
let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shot) dt = 0; // staged scenes are frozen renders

  view.touch = input.touch;
  if (input.wasPressed('KeyM')) { sound.ensure(); sound.setMuted(!sound.muted); toast(sound.muted ? 'Muted' : 'Sound on'); }
  if (input.wasPressed('KeyH')) help = !help;
  if (input.wasPressed('KeyP', 'Escape') && screen === 'race') paused = !paused;

  if (!shot) {
    if (screen === 'title') {
      view.time += dt;
      for (let i = 0; i < 3; i++) {
        if (input.wasPressed(`Digit${i + 1}`)) { newRace(i); }
      }
      if (input.wasPressed('Enter', 'Space') || input.tap) {
        sound.ensure();
        newRace(selectedTrack);
        screen = 'race';
      }
    } else if (screen === 'race' && !paused && !help) {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        view.time += STEP;
        const events = race.step(STEP, input.drive());
        handleEvents(events);
        const player = race.player;
        const seg = track.segmentAt(player.z);
        view.skyX += seg.curve * (player.speed / MAX_SPEED) * STEP * 150;
        if (player.drifting && player.speed > MAX_SPEED * 0.4) {
          spawnParticles('smoke', FIELD.width / 2, FIELD.height - 60, 2);
        }
        if (race.phase === 'finished' && finishTimer > 0) {
          finishTimer -= STEP;
          if (finishTimer <= 0) {
            screen = 'podium';
            spawnParticles('confetti', 0, 0, 130);
          }
        }
      }
      stepParticles(dt);
      const p = race.player;
      sound.update(p.speed / MAX_SPEED, p.drifting, race.phase === 'racing');
      const announce = `Position ${p.place} of 8, lap ${Math.min(p.lap, race.laps)} of ${race.laps}`;
      if (announce !== announced) { announced = announce; status.textContent = announce; }
    } else if (screen === 'podium') {
      view.time += dt;
      stepParticles(dt);
      if (view.particles.length < 40 && Math.random() < 0.03) spawnParticles('confetti', 0, 0, 24);
      if (input.wasPressed('Enter', 'Space') || input.tap) { newRace(selectedTrack); screen = 'race'; }
      if (input.wasPressed('KeyT')) { newRace(selectedTrack); screen = 'title'; }
    }
  }

  // draw
  if (screen === 'title') drawTitle(g, race, view, selectedTrack);
  else if (screen === 'podium') drawPodium(g, race, view);
  else {
    renderRace(g, race, view);
    if (shot === 'cover') drawCoverBanner();
    if (paused) {
      g.fillStyle = 'rgba(5,30,48,0.55)';
      g.fillRect(0, 0, FIELD.width, FIELD.height);
      g.font = `bold 64px ${FONT}`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffffff';
      g.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 30);
      g.font = `bold 24px ${FONT}`;
      g.fillText('P to resume · H for help', FIELD.width / 2, FIELD.height / 2 + 30);
    }
  }
  if (help) drawHelp(g);
  input.endFrame();
}

if (shot) stageShot(shot);
requestAnimationFrame(frame);
