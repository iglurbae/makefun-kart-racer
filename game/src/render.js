// Renderer: pseudo-3D road projection (segment polygons, fog, clipped
// sprites), a bright seaside sky with sea, balloons and hills, the full race
// HUD (position, lap, standings, minimap, speedometer, item slot, drift
// charge), plus title, podium and help screens. All canvas 2D, all procedural.

import {
  FIELD, SEG_LEN, ROAD_HALF, CAMERA_H, CAMERA_DEPTH, PLAYER_Z, DRAW_DIST,
  FOG_DENSITY, MAX_SPEED, DRIFT_CHARGE_TIME, ITEMS, TRACKS, FONT, kmh,
} from './config.js';
import { sprites, kartSprite, SPRITE_WORLD_H } from './sprites.js';
import { clamp } from './track.js';

const W = FIELD.width, H = FIELD.height;
const KART_WORLD_W = 640;

export const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 10 > 3 || (n % 100 >= 11 && n % 100 <= 13) ? 0 : n % 10]}`;
export function fmtTime(t) {
  if (t === null || t === undefined) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

const kartArt = {};
export function kartArtFor(def, idx) {
  if (!kartArt[idx]) kartArt[idx] = kartSprite(def, idx + 1);
  return kartArt[idx];
}

function poly(g, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.lineTo(x4, y4);
  g.closePath(); g.fill();
}
function rr(g, x, y, w, h, r, fill, stroke) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke(); }
}
function text(g, str, x, y, size, color, align = 'left', weight = 'bold') {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align; g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(str, x, y);
}
function shadowText(g, str, x, y, size, color, align = 'center') {
  g.font = `bold ${size}px ${FONT}`;
  g.textAlign = align; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(10,35,55,0.55)';
  g.fillText(str, x + 3, y + 4);
  g.fillStyle = color;
  g.fillText(str, x, y);
}

// --- sky, sea and distant scenery ---------------------------------------------
function drawSky(g, pal, view) {
  const grad = g.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyLow);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // sun with soft rays
  const sunX = W * 0.8 - (view.skyX * 0.12 % (W * 1.4)), sunY = 96;
  const glow = g.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, 'rgba(255,246,190,0.95)');
  glow.addColorStop(0.35, 'rgba(255,240,170,0.45)');
  glow.addColorStop(1, 'rgba(255,240,170,0)');
  g.fillStyle = glow;
  g.beginPath(); g.arc(sunX, sunY, 150, 0, Math.PI * 2); g.fill();
  g.fillStyle = pal.sun;
  g.beginPath(); g.arc(sunX, sunY, 42, 0, Math.PI * 2); g.fill();

  // clouds drifting with the curve scroll
  g.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 331 + 90 - view.skyX * (0.25 + i * 0.03)) % (W + 360) + W + 360) % (W + 360) - 180;
    const cy = 44 + (i % 4) * 42 + Math.sin(view.time * 0.2 + i) * 3;
    const s = 0.7 + (i % 3) * 0.35;
    for (const [ox, oy, r] of [[0, 0, 34], [-34, 8, 24], [36, 8, 26], [4, -14, 26]]) {
      g.beginPath(); g.ellipse(cx + ox * s, cy + oy * s, r * s * 1.5, r * s * 0.62, 0, 0, Math.PI * 2); g.fill();
    }
  }

  // hot-air balloons over the harbour
  const balloonCols = [['#e63946', '#ffd60a'], ['#2ec4b6', '#ffffff'], ['#ff70a6', '#4361ee']];
  balloonCols.forEach(([a, b], i) => {
    const bx = ((i * 470 + 210 - view.skyX * 0.18 + view.time * 6) % (W + 300) + W + 300) % (W + 300) - 150;
    const by = 92 + i * 52 + Math.sin(view.time * 0.5 + i * 2) * 9;
    for (let sIdx = 0; sIdx < 6; sIdx++) {
      g.fillStyle = sIdx % 2 ? a : b;
      g.beginPath();
      g.moveTo(bx, by);
      g.ellipse(bx, by, 34, 40, 0, (sIdx / 6) * Math.PI * 2, ((sIdx + 1) / 6) * Math.PI * 2);
      g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(90,50,20,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(bx, by, 34, 40, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(70,50,30,0.8)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx - 14, by + 34); g.lineTo(bx - 9, by + 52);
    g.moveTo(bx + 14, by + 34); g.lineTo(bx + 9, by + 52); g.stroke();
    rr(g, bx - 11, by + 50, 22, 16, 3, '#8a5a33');
  });

  // distant hills, two parallax layers
  for (const [color, base, amp, par] of [[pal.hillFar, 348, 66, 0.35], [pal.hillNear, 372, 44, 0.6]]) {
    g.fillStyle = color;
    g.beginPath(); g.moveTo(0, base);
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin((x + view.skyX * par) * 0.004)) * amp
        - Math.sin((x + view.skyX * par) * 0.011) * amp * 0.3;
      g.lineTo(x, y);
    }
    g.lineTo(W, base + 30); g.lineTo(0, base + 30);
    g.closePath(); g.fill();
  }

  // sea band at the horizon with moving sparkle
  const seaY = 356;
  const seaGrad = g.createLinearGradient(0, seaY, 0, H);
  seaGrad.addColorStop(0, pal.sea);
  seaGrad.addColorStop(1, pal.seaDeep);
  g.fillStyle = seaGrad;
  g.fillRect(0, seaY, W, H - seaY);
  g.strokeStyle = pal.foam; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const wx = ((i * 197 + view.time * (14 + i % 5 * 6)) % (W + 120)) - 60;
    const wy = seaY + 8 + (i % 6) * 13;
    g.globalAlpha = 0.35 + (i % 4) * 0.14;
    g.beginPath();
    g.arc(wx, wy, 13 + (i % 3) * 6, Math.PI * 1.08, Math.PI * 1.62);
    g.stroke();
  }
  g.globalAlpha = 1;
  // sailboats on the horizon
  for (let i = 0; i < 4; i++) {
    const bx = ((i * 389 + 140 - view.skyX * 0.5) % (W + 240) + W + 240) % (W + 240) - 120;
    const by = seaY + 16 + (i % 2) * 22;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(bx, by - 30); g.lineTo(bx, by); g.lineTo(bx + 22, by); g.closePath(); g.fill();
    g.fillStyle = ['#e63946', '#ffd60a', '#2ec4b6', '#ff70a6'][i];
    g.beginPath(); g.moveTo(bx - 3, by - 24); g.lineTo(bx - 3, by); g.lineTo(bx - 18, by); g.closePath(); g.fill();
    g.fillStyle = '#6b4226'; g.fillRect(bx - 18, by, 42, 5);
  }
}

// --- road ----------------------------------------------------------------------
function project(p, cameraX, cameraY, cameraZ) {
  const dz = Math.max(1, p.z - cameraZ);
  p.scale = CAMERA_DEPTH / dz;
  p.screenX = W / 2 + (p.scale * cameraX * W) / 2;
  p.screenY = H / 2 + (p.scale * (cameraY - p.y) * H) / 2;
  p.screenW = (p.scale * ROAD_HALF * W) / 2;
  p.cameraZ = dz;
}

function drawSegment(g, pal, seg, x1, y1, w1, x2, y2, w2) {
  // Land is a wide trapezoid around the road; the sea shows beyond it.
  const land = seg.band ? pal.landA : pal.landB;
  poly(g, x1 - w1 * 4.3, y1, x1 + w1 * 4.3, y1, x2 + w2 * 4.3, y2, x2 - w2 * 4.3, y2, land);
  // sandy verge strips hugging the road
  const v1 = w1 * 1.32, v2 = w2 * 1.32;
  poly(g, x1 - v1, y1, x1 + v1, y1, x2 + v2, y2, x2 - v2, y2, pal.sand);
  const r1 = w1 * 1.14, r2 = w2 * 1.14;
  poly(g, x1 - r1, y1, x1 + r1, y1, x2 + r2, y2, x2 - r2, y2, seg.band ? pal.rumbleA : pal.rumbleB);
  poly(g, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, seg.band ? pal.roadA : pal.roadB);
  if (seg.band) { // lane markers at thirds
    const lw1 = w1 * 0.022, lw2 = w2 * 0.022;
    for (const laneX of [-1 / 3, 1 / 3]) {
      poly(g, x1 + laneX * w1 - lw1, y1, x1 + laneX * w1 + lw1, y1,
        x2 + laneX * w2 + lw2, y2, x2 + laneX * w2 - lw2, y2, pal.lane);
    }
  }
  if (seg.index < 2) { // chequered start/finish line
    const cols = 10;
    for (let i = 0; i < cols; i++) {
      const fx1 = x1 - w1 + (2 * w1 * i) / cols, fx2 = x1 - w1 + (2 * w1 * (i + 1)) / cols;
      const gx1 = x2 - w2 + (2 * w2 * i) / cols, gx2 = x2 - w2 + (2 * w2 * (i + 1)) / cols;
      poly(g, fx1, y1, fx2, y1, gx2, y2, gx1, y2, (i + seg.index) % 2 ? '#212529' : '#ffffff');
    }
  }
}

function drawSpriteClipped(g, img, destX, destY, destW, destH, clipY) {
  let sh = img.height, dh = destH;
  if (destY + destH > clipY) {
    const cut = (destY + destH - clipY) / destH;
    if (cut >= 1) return;
    sh = img.height * (1 - cut);
    dh = destH * (1 - cut);
  }
  g.drawImage(img, 0, 0, img.width, sh, destX, destY, destW, dh);
}

export function renderRace(g, race, view) {
  const track = race.track;
  const pal = track.def.palette;
  const player = race.player;
  const art = sprites();

  drawSky(g, pal, view);

  const cameraPos = player.z - PLAYER_Z;
  const baseSeg = track.segmentAt(cameraPos);
  const basePct = (((cameraPos % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const playerSeg = track.segmentAt(player.z + PLAYER_Z);
  const playerPct = ((player.z + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.y + (playerSeg.p2.y - playerSeg.p1.y) * playerPct;

  let maxY = H;
  let x = 0;
  let dx = -(baseSeg.curve * basePct);
  const drawn = [];

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSeg.index + n) % track.count];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DIST, 2) * 2.2);
    seg.clip = maxY;
    const camZ = cameraPos - (seg.looped ? track.length : 0);
    project(seg.p1, player.x * ROAD_HALF - x, CAMERA_H + playerY, camZ);
    project(seg.p2, player.x * ROAD_HALF - x - dx, CAMERA_H + playerY, camZ);
    x += dx;
    dx += seg.curve;
    if (seg.p1.cameraZ <= CAMERA_DEPTH || seg.p2.screenY >= seg.p1.screenY || seg.p2.screenY >= maxY) continue;
    drawSegment(g, pal, seg, seg.p1.screenX, seg.p1.screenY, seg.p1.screenW,
      seg.p2.screenX, seg.p2.screenY, seg.p2.screenW);
    // boost pads painted on the asphalt
    for (const pad of seg.pads) {
      const px1 = seg.p1.screenX + pad.offset * seg.p1.screenW;
      const px2 = seg.p2.screenX + pad.offset * seg.p2.screenW;
      const pw1 = seg.p1.screenW * 0.34, pw2 = seg.p2.screenW * 0.34;
      poly(g, px1 - pw1, seg.p1.screenY, px1 + pw1, seg.p1.screenY,
        px2 + pw2, seg.p2.screenY, px2 - pw2, seg.p2.screenY, '#00c2a8');
      poly(g, px1 - pw1 * 0.55, seg.p1.screenY, px1, seg.p1.screenY - (seg.p1.screenY - seg.p2.screenY) * 0.55,
        px1 + pw1 * 0.55, seg.p1.screenY, px1, seg.p1.screenY, '#eafffb');
    }
    if (seg.fog < 0.98) {
      g.globalAlpha = 1 - seg.fog;
      g.fillStyle = pal.fog;
      g.fillRect(0, seg.p2.screenY, W, seg.p1.screenY - seg.p2.screenY);
      g.globalAlpha = 1;
    }
    maxY = seg.p1.screenY;
    drawn.push(seg);
  }

  // Sprites, boxes, bananas, rockets and rival karts, far to near.
  const kartSeg = new Map();
  for (const kart of race.karts) {
    if (kart.isPlayer) continue;
    if (kart.total < player.total - SEG_LEN * 0.6) continue; // behind the camera
    kartSeg.set(track.segmentAt(kart.z).index, [...(kartSeg.get(track.segmentAt(kart.z).index) ?? []), kart]);
  }
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const scale = seg.p1.scale;
    for (const spr of seg.sprites) {
      const img = art[spr.kind];
      const destH = (scale * SPRITE_WORLD_H[spr.kind] * H) / 2;
      const destW = destH * (img.width / img.height);
      const destX = seg.p1.screenX + scale * spr.offset * ROAD_HALF * (W / 2) - destW / 2;
      const destY = seg.p1.screenY - destH;
      drawSpriteClipped(g, img, destX, destY, destW, destH, seg.clip);
    }
    for (const box of seg.boxes) {
      if (box.taken) continue;
      const bob = Math.sin(view.time * 3.2 + seg.index) * 90;
      const destH = (scale * SPRITE_WORLD_H.itembox * H) / 2;
      const destX = seg.p1.screenX + scale * box.offset * ROAD_HALF * (W / 2) - destH / 2;
      const destY = seg.p1.screenY - destH - (scale * (430 + bob) * H) / 2;
      // glow halo so boxes read at distance
      g.globalAlpha = 0.35 + 0.15 * Math.sin(view.time * 5 + seg.index);
      g.fillStyle = '#ffe066';
      g.beginPath(); g.arc(destX + destH / 2, destY + destH / 2, destH * 0.72, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      drawSpriteClipped(g, art.itembox, destX, destY, destH, destH, seg.clip);
    }
    for (const banana of seg.bananas) {
      const destH = (scale * SPRITE_WORLD_H.banana * H) / 2;
      const destW = destH * (art.banana.width / art.banana.height);
      const destX = seg.p1.screenX + scale * banana.offset * ROAD_HALF * (W / 2) - destW / 2;
      drawSpriteClipped(g, art.banana, destX, seg.p1.screenY - destH, destW, destH, seg.clip);
    }
    for (const rocket of race.rockets) {
      const rz = ((rocket.total % track.length) + track.length) % track.length;
      if (track.segmentAt(rz).index !== seg.index) continue;
      const destH = (scale * SPRITE_WORLD_H.rocket * H) / 2;
      const destW = destH * (art.rocket.width / art.rocket.height);
      const destX = seg.p1.screenX + scale * rocket.x * ROAD_HALF * (W / 2) - destW / 2;
      const destY = seg.p1.screenY - destH - (scale * 700 * H) / 2;
      drawSpriteClipped(g, art.rocket, destX, destY, destW, destH, seg.clip);
    }
    for (const kart of kartSeg.get(seg.index) ?? []) {
      const pct = (kart.z % SEG_LEN) / SEG_LEN;
      const kScale = seg.p1.scale + (seg.p2.scale - seg.p1.scale) * pct;
      const roadX = seg.p1.screenX + (seg.p2.screenX - seg.p1.screenX) * pct;
      const roadY = seg.p1.screenY + (seg.p2.screenY - seg.p1.screenY) * pct;
      const destW = (kScale * KART_WORLD_W * W) / 2;
      const img = kartArtFor(kart.def, kart.idx);
      const destH = destW * (img.height / img.width);
      const destX = roadX + kScale * kart.x * ROAD_HALF * (W / 2) - destW / 2;
      const bounce = Math.abs(Math.sin(view.time * 22 + kart.idx * 2)) * destH * 0.012 * (kart.speed / MAX_SPEED);
      g.save();
      g.translate(destX + destW / 2, roadY - destH / 2 - bounce);
      g.rotate(kart.spin > 0 ? kart.spinAngle : kart.steerVis * 0.06 + (kart.drifting ? kart.driftDir * 0.16 : 0));
      drawSpriteClipped(g, img, -destW / 2, -destH / 2, destW, destH, seg.clip - (roadY - destH / 2 - bounce));
      g.restore();
      if (kart.shield > 0) {
        g.strokeStyle = 'rgba(76,201,240,0.9)'; g.lineWidth = 3;
        g.fillStyle = 'rgba(76,201,240,0.16)';
        g.beginPath(); g.arc(destX + destW / 2, roadY - destH * 0.45, destW * 0.58, 0, Math.PI * 2);
        g.fill(); g.stroke();
      }
      if (kart.boost > 0) drawFlames(g, destX + destW / 2, roadY - destH * 0.06, destW * 0.5, view.time);
      // name tag for nearby rivals
      if (destW > 64) {
        rr(g, destX + destW / 2 - 44, roadY - destH - 30, 88, 22, 11, 'rgba(8,38,58,0.62)');
        text(g, `${kart.place}. ${kart.name}`, destX + destW / 2, roadY - destH - 18, 14, '#ffffff', 'center');
      }
    }
  }

  drawParticles(g, view.particles);
  drawPlayerKart(g, race, view);
  if (!view.hideHud) drawHud(g, race, view);
}

function drawFlames(g, cx, cy, size, time) {
  for (const s of [-0.32, 0.32]) {
    const flick = 0.8 + 0.45 * Math.sin(time * 46 + s * 20);
    const len = size * 0.85 * flick;
    const grad = g.createLinearGradient(cx + s * size, cy, cx + s * size, cy + len);
    grad.addColorStop(0, 'rgba(255,240,170,0.95)');
    grad.addColorStop(0.4, 'rgba(255,140,0,0.9)');
    grad.addColorStop(1, 'rgba(230,57,70,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(cx + s * size - size * 0.13, cy);
    g.lineTo(cx + s * size, cy + len);
    g.lineTo(cx + s * size + size * 0.13, cy);
    g.closePath(); g.fill();
  }
}

export function drawParticles(g, particles) {
  for (const p of particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    g.globalAlpha = a * (p.alpha ?? 1);
    g.fillStyle = p.color;
    if (p.shape === 'rect') {
      g.save();
      g.translate(p.x, p.y); g.rotate(p.rot ?? 0);
      g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      g.restore();
    } else {
      g.beginPath(); g.arc(p.x, p.y, p.size * (p.grow ? 1.6 - a * 0.6 : 1), 0, Math.PI * 2); g.fill();
    }
  }
  g.globalAlpha = 1;
}

function drawPlayerKart(g, race, view) {
  const kart = race.player;
  const img = kartArtFor(kart.def, kart.idx);
  const speedPct = kart.speed / MAX_SPEED;
  const destW = 372;
  const destH = destW * (img.height / img.width);
  const offroad = Math.abs(kart.x) > 1;
  const shake = offroad && speedPct > 0.15 ? Math.sin(view.time * 70) * 4 : 0;
  const bounce = Math.abs(Math.sin(view.time * 18)) * 3 * speedPct;
  const cx = W / 2 + kart.steerVis * 26 + (kart.drifting ? kart.driftDir * 18 : 0) + shake;
  const cy = H - destH / 2 + 16 - bounce;
  if (kart.boost > 0) drawFlames(g, cx, cy + destH * 0.34, destW * 0.62, view.time);
  g.save();
  g.translate(cx, cy);
  g.rotate(kart.spin > 0 ? kart.spinAngle : kart.steerVis * 0.045 + (kart.drifting ? kart.driftDir * 0.13 : 0));
  g.drawImage(img, -destW / 2, -destH / 2, destW, destH);
  g.restore();
  if (kart.shield > 0) {
    const r = destW * 0.6 + Math.sin(view.time * 6) * 5;
    g.strokeStyle = 'rgba(76,201,240,0.95)'; g.lineWidth = 4;
    g.fillStyle = 'rgba(76,201,240,0.13)';
    g.beginPath(); g.arc(cx, cy - destH * 0.08, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cy - destH * 0.08, r * 0.92, Math.PI * 1.15, Math.PI * 1.55); g.stroke();
  }
  // speed lines at boost
  if (kart.boost > 0) {
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const sx = (i * 173 + view.time * 900) % W;
      const sy = 120 + (i * 61) % 420;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - 46, sy + 12); g.stroke();
    }
  }
}

// --- HUD -----------------------------------------------------------------------
function panel(g, x, y, w, h, alpha = 0.62) {
  rr(g, x, y, w, h, 16, `rgba(7,38,60,${alpha})`, 'rgba(255,255,255,0.35)');
}

function drawHud(g, race, view) {
  const player = race.player;
  const pal = race.track.def.palette;

  // position + lap, top-left
  panel(g, 18, 16, 216, 112);
  shadowText(g, ordinal(player.place), 64, 62, 56, '#ffd60a', 'center');
  text(g, '/ 8', 116, 76, 24, 'rgba(255,255,255,0.85)');
  text(g, `LAP ${Math.min(player.lap, race.laps)}/${race.laps}`, 222, 40, 26, '#ffffff', 'right');
  // lap progress dots
  for (let i = 0; i < race.laps; i++) {
    g.fillStyle = i < player.lap - 1 ? '#2ec4b6' : i === player.lap - 1 ? '#ffd60a' : 'rgba(255,255,255,0.3)';
    g.beginPath(); g.arc(42 + i * 28, 104, 9, 0, Math.PI * 2); g.fill();
  }
  text(g, race.track.def.name, 222, 104, 15, 'rgba(255,255,255,0.85)', 'right');

  // race clock, top-centre
  panel(g, W / 2 - 128, 16, 256, 66);
  text(g, fmtTime(race.time), W / 2, 40, 34, '#ffffff', 'center');
  text(g, `BEST LAP ${fmtTime(player.bestLap)}`, W / 2, 68, 16, '#8fd4f2', 'center');

  // live standings, top-right
  panel(g, W - 236, 16, 218, 8 * 27 + 40);
  text(g, 'STANDINGS', W - 127, 36, 17, '#ffd60a', 'center');
  race.standings.forEach((kart, i) => {
    const y = 66 + i * 27;
    if (kart.isPlayer) rr(g, W - 228, y - 12, 202, 24, 8, 'rgba(255,214,10,0.32)');
    text(g, `${kart.place}`, W - 214, y, 17, '#ffffff');
    g.fillStyle = kart.def.kart;
    g.beginPath(); g.arc(W - 188, y, 8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5; g.stroke();
    text(g, kart.name, W - 172, y, 17, kart.isPlayer ? '#ffe98a' : '#ffffff');
    if (kart.finished) text(g, fmtTime(kart.finishTime), W - 34, y, 14, '#8fd4f2', 'right');
    else if (kart.item) text(g, ITEMS[kart.item].icon, W - 36, y, 16, ITEMS[kart.item].color, 'center');
  });

  // minimap, bottom-left
  const mapX = 18, mapY = H - 196, mapW = 196, mapH = 178;
  panel(g, mapX, mapY, mapW, mapH);
  text(g, race.track.def.place.toUpperCase(), mapX + mapW / 2, mapY + 20, 13, '#8fd4f2', 'center');
  const pts = race.track.map.map((_, i) => {
    const t = i / race.track.map.length;
    return race.track.mapPoint(t * race.track.length);
  });
  // aspect-preserving fit of the 0..1 outline into the panel
  const rangeX = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x)) || 1;
  const rangeY = Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y)) || 1;
  const fit = Math.min((mapW - 44) / rangeX, (mapH - 58) / rangeY);
  const offX = mapX + (mapW - rangeX * fit) / 2;
  const offY = mapY + 34 + (mapH - 50 - rangeY * fit) / 2;
  const toMap = (p) => [offX + p.x * fit, offY + p.y * fit];
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 7; g.lineJoin = 'round';
  g.beginPath();
  pts.forEach((p, i) => {
    const [px, py] = toMap(p);
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  });
  g.closePath(); g.stroke();
  g.strokeStyle = pal.rumbleA; g.lineWidth = 3; g.stroke();
  for (const kart of race.karts) {
    const [px, py] = toMap(race.track.mapPoint(kart.z));
    g.fillStyle = kart.def.kart;
    g.beginPath(); g.arc(px, py, kart.isPlayer ? 8 : 6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.4)';
    g.lineWidth = kart.isPlayer ? 3 : 1.5; g.stroke();
  }

  // speedometer + drift charge, bottom-right
  const sx = W - 128, sy = H - 108;
  panel(g, W - 236, H - 196, 218, 178);
  const speedPct = clamp(player.speed / (MAX_SPEED * 1.42), 0, 1);
  g.lineWidth = 15; g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.beginPath(); g.arc(sx, sy + 12, 72, Math.PI * 0.78, Math.PI * 2.22); g.stroke();
  g.strokeStyle = player.boost > 0 ? '#ff8500' : '#2ec4b6';
  g.beginPath(); g.arc(sx, sy + 12, 72, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * speedPct)); g.stroke();
  shadowText(g, String(kmh(player.speed)), sx, sy + 2, 52, '#ffffff');
  text(g, 'km/h', sx, sy + 40, 17, '#8fd4f2', 'center');
  // drift charge bar
  const charge = clamp(player.driftCharge / DRIFT_CHARGE_TIME, 0, 1);
  text(g, player.drifting ? (charge >= 1 ? 'RELEASE FOR TURBO!' : 'DRIFTING…') : 'DRIFT  SHIFT', sx, H - 44, 15,
    charge >= 1 ? '#ffd60a' : 'rgba(255,255,255,0.8)', 'center');
  rr(g, sx - 78, H - 32, 156, 12, 6, 'rgba(255,255,255,0.18)');
  if (charge > 0) rr(g, sx - 78, H - 32, 156 * charge, 12, 6, charge >= 1 ? '#ffd60a' : '#4cc9f0');

  // item slot, right of the player kart
  const ix = W / 2 + 232, iy = H - 148;
  panel(g, ix, iy, 116, 116, 0.7);
  if (player.item) {
    const item = ITEMS[player.item];
    const pulse = 1 + Math.sin(view.time * 6) * 0.05;
    rr(g, ix + 12, iy + 10, 92, 66, 14, item.color);
    shadowText(g, item.icon, ix + 58, iy + 44, Math.round(46 * pulse), '#ffffff');
    text(g, item.label.toUpperCase(), ix + 58, iy + 92, 19, '#ffffff', 'center');
  } else {
    text(g, '?', ix + 58, iy + 44, 46, 'rgba(255,255,255,0.35)', 'center');
    text(g, 'ITEM BOX', ix + 58, iy + 92, 16, 'rgba(255,255,255,0.6)', 'center');
  }
  text(g, 'SPACE', ix + 58, iy + 130, 13, 'rgba(255,255,255,0.75)', 'center');

  // centre banner (GO!, FINAL LAP!, item toasts)
  if (race.message && race.time < race.message.until) {
    const a = clamp((race.message.until - race.time) / 0.35, 0, 1);
    g.globalAlpha = a;
    shadowText(g, race.message.text, W / 2, 196, 64, '#ffd60a');
    g.globalAlpha = 1;
  }
  if (view.toast && view.time < view.toast.until) {
    panel(g, W / 2 - 210, 238, 420, 44, 0.66);
    text(g, view.toast.text, W / 2, 260, 22, '#ffffff', 'center');
  }

  // countdown lights + number
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countT);
    for (let i = 0; i < 3; i++) {
      const lit = race.countT <= 3.6 - i * 1.0 && race.countT > 0.6;
      g.fillStyle = lit ? '#e63946' : 'rgba(20,30,40,0.75)';
      g.beginPath(); g.arc(W / 2 - 62 + i * 62, 150, 26, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.stroke();
      if (lit) {
        g.fillStyle = 'rgba(255,120,120,0.85)';
        g.beginPath(); g.arc(W / 2 - 62 + i * 62 - 8, 141, 8, 0, Math.PI * 2); g.fill();
      }
    }
    if (n >= 1 && n <= 3) shadowText(g, String(n), W / 2, 268, 120, '#ffffff');
    text(g, 'Hold ↑ to rev — launch on GO!', W / 2, 348, 24, '#ffffff', 'center');
  }

  if (view.touch) drawTouchButtons(g, view);
}

function drawTouchButtons(g, view) {
  const btn = (x, y, r, label, active) => {
    g.globalAlpha = active ? 0.75 : 0.42;
    g.fillStyle = '#07304a';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.stroke();
    g.globalAlpha = 1;
    text(g, label, x, y, 26, '#ffffff', 'center');
  };
  const t = view.touchState ?? {};
  btn(86, H - 250, 46, '◀', t.left);
  btn(196, H - 250, 46, '▶', t.right);
  btn(W - 86, H - 250, 46, '▲', t.up);
  btn(W - 196, H - 250, 46, '▼', t.down);
  btn(W / 2 - 150, H - 70, 38, 'DRIFT', t.drift);
  btn(W / 2 + 150, H - 70, 38, 'ITEM', t.item);
}

// --- title / podium / help -------------------------------------------------------
export function drawTitle(g, race, view, selectedTrack) {
  renderRace(g, race, { ...view, hideHud: true });
  // The renderRace HUD is part of the scene behind the title only in shots;
  // here a soft top banner carries the name over the live grid.
  const grad = g.createLinearGradient(0, 0, 0, 300);
  grad.addColorStop(0, 'rgba(6,45,72,0.78)');
  grad.addColorStop(1, 'rgba(6,45,72,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, 300);
  shadowText(g, 'HARBORLIGHT', W / 2, 74, 86, '#ffd60a');
  shadowText(g, 'GRAND PRIX', W / 2, 148, 64, '#ffffff');
  text(g, '8 racers · 3 laps · 3 seaside tracks · drift turbos · rockets, bananas & shields',
    W / 2, 196, 23, '#dff6ff', 'center');

  // track cards
  TRACKS.forEach((def, i) => {
    const cw = 330, ch = 118;
    const cx = W / 2 + (i - 1) * (cw + 26) - cw / 2;
    const cy = H - ch - 96;
    const selected = i === selectedTrack;
    rr(g, cx, cy, cw, ch, 18, selected ? 'rgba(255,214,10,0.94)' : 'rgba(7,38,60,0.78)',
      selected ? '#ffffff' : 'rgba(255,255,255,0.4)');
    const ink = selected ? '#5c3d00' : '#ffffff';
    const sub = selected ? '#7a5200' : '#8fd4f2';
    text(g, `${i + 1}. ${def.name}`, cx + cw / 2, cy + 32, 27, ink, 'center');
    text(g, def.place, cx + cw / 2, cy + 62, 19, sub, 'center');
    text(g, `${def.lengthKm} · ${def.laps} laps · ${def.difficulty}`, cx + cw / 2, cy + 92, 19, ink, 'center');
  });
  rr(g, W / 2 - 300, H - 82, 600, 50, 25, 'rgba(230,57,70,0.95)', '#ffffff');
  text(g, 'ENTER / TAP  —  START RACE', W / 2, H - 57, 26, '#ffffff', 'center');
  text(g, '←→ steer · ↑ accelerate · ↓ brake · SHIFT drift · SPACE item · P pause · H help · M mute',
    W / 2, H - 16, 16, 'rgba(255,255,255,0.92)', 'center');
}

export function drawPodium(g, race, view) {
  const pal = race.track.def.palette;
  drawSky(g, pal, view);
  // festival ground + crowd band
  g.fillStyle = pal.landA; g.fillRect(0, 430, W, H - 430);
  g.fillStyle = pal.sand; g.fillRect(0, 430, W, 26);
  const art = sprites();
  g.drawImage(art.grandstand, 30, 196, 470, 250);
  g.drawImage(art.lighthouse, W - 240, 120, 190, 380);
  g.drawImage(art.ferris, W - 520, 150, 300, 300);

  shadowText(g, '★  PODIUM  ★', W / 2 - 170, 84, 64, '#ffd60a');
  const results = race.results();
  const playerPlace = race.player.place;
  shadowText(g, playerPlace === 1 ? 'YOU WIN THE HARBORLIGHT CUP!' : `You finished ${ordinal(playerPlace)} of 8`,
    W / 2 - 170, 140, 30, '#ffffff');

  // three steps with the top-3 karts
  const steps = [
    { place: 2, x: 170, top: 520, h: 110, color: '#c0c8d0' },
    { place: 1, x: 400, top: 462, h: 168, color: '#ffd60a' },
    { place: 3, x: 630, top: 556, h: 74, color: '#e0a458' },
  ];
  for (const step of steps) {
    const kart = race.standings[step.place - 1];
    rr(g, step.x, step.top, 210, step.h, 10, step.color, 'rgba(255,255,255,0.7)');
    shadowText(g, String(step.place), step.x + 105, step.top + step.h / 2 + 8, 64, 'rgba(60,40,0,0.55)');
    const img = kartArtFor(kart.def, kart.idx);
    const kw = step.place === 1 ? 300 : 248;
    const kh = kw * (img.height / img.width);
    const bounce = Math.abs(Math.sin(view.time * 3.4 + step.place)) * (step.place === 1 ? 12 : 6);
    g.drawImage(img, step.x + 105 - kw / 2, step.top - kh + 14 - bounce, kw, kh);
    rr(g, step.x + 30, step.top - kh - 34 - bounce, 150, 34, 17,
      kart.isPlayer ? 'rgba(230,57,70,0.95)' : 'rgba(7,38,60,0.8)');
    text(g, kart.name, step.x + 105, step.top - kh - 17 - bounce, 22, '#ffffff', 'center');
  }

  // full results table
  panel(g, W - 356, 250, 330, 8 * 34 + 64, 0.72);
  text(g, 'FINAL RESULTS', W - 191, 282, 22, '#ffd60a', 'center');
  results.forEach((r, i) => {
    const y = 322 + i * 34;
    if (r.isPlayer) rr(g, W - 344, y - 15, 306, 30, 9, 'rgba(255,214,10,0.32)');
    text(g, ordinal(r.place), W - 330, y, 20, '#ffffff');
    text(g, r.name, W - 262, y, 20, r.isPlayer ? '#ffe98a' : '#ffffff');
    text(g, r.finishTime ? fmtTime(r.finishTime) : '—', W - 52, y, 18, '#8fd4f2', 'right');
  });
  text(g, `Your best lap ${fmtTime(race.player.bestLap)}`, W - 191, 322 + 8 * 34 + 6, 18, '#ffffff', 'center');

  drawParticles(g, view.particles);
  rr(g, 250, H - 66, 460, 48, 24, 'rgba(230,57,70,0.95)', '#ffffff');
  text(g, 'ENTER — RACE AGAIN · T — TRACKS', 480, H - 42, 23, '#ffffff', 'center');
}

export function drawHelp(g) {
  g.fillStyle = 'rgba(5,30,48,0.72)';
  g.fillRect(0, 0, W, H);
  panel(g, W / 2 - 380, 92, 760, 536, 0.92);
  shadowText(g, 'HOW TO RACE', W / 2, 140, 44, '#ffd60a');
  const lines = [
    ['← →  or  A / D', 'Steer'],
    ['↑  or  W', 'Accelerate (hold on the grid to rev)'],
    ['↓  or  S', 'Brake / reverse-light'],
    ['SHIFT + steer', 'Drift — fill the bar, release for a mini-turbo'],
    ['SPACE  or  E', 'Use item: Turbo · Banana · Shield · Rocket'],
    ['Item boxes', 'Drive through the ? boxes — trailing racers draw stronger items'],
    ['Boost pads', 'Teal chevrons on the asphalt give a free burst'],
    ['Off-road', 'Sand and grass slow you down; barriers bounce you back'],
    ['P / H / M', 'Pause · this help · mute'],
    ['Touch', 'On-screen buttons appear on touch devices'],
  ];
  lines.forEach(([key, what], i) => {
    const y = 196 + i * 40;
    text(g, key, W / 2 - 340, y, 21, '#8fd4f2');
    text(g, what, W / 2 - 60, y, 21, '#ffffff');
  });
  text(g, 'Finish 3 laps ahead of Marina, Captain Ryo, Pippa, Old Salty, Ziggy, Noor and Barnaby.',
    W / 2, 606, 19, '#dff6ff', 'center');
}
