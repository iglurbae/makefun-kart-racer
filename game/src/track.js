// Track building: turns a track definition's [enter, hold, leave, curve, hill]
// pieces into road segments with eased curves and hills, roadside scenery,
// item-box rows, boost pads, landmarks and a minimap outline. Pure data — the
// renderer projects it, the race logic drives on it, node tests build it.

import { SEG_LEN, RUMBLE } from './config.js';
import { makeRng, pick, range } from './random.js';

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function buildTrack(def, seed = 1) {
  const rng = makeRng(seed * 7919 + def.id.length * 131);
  const segments = [];
  let lastY = 0;

  const addSegment = (curve, y) => {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      p1: { y: lastY, z: n * SEG_LEN },
      p2: { y, z: (n + 1) * SEG_LEN },
      band: Math.floor(n / RUMBLE) % 2,
      sprites: [],       // {kind, offset} roadside scenery, offset in road-half units
      boxes: [],         // {offset, taken, respawn} floating item boxes
      pads: [],          // {offset} boost pads painted on the road
      bananas: [],       // {offset, owner} dropped peels (race state, reset per race)
    });
    lastY = y;
  };
  const addRoad = (enter, hold, leave, curve, hill) => {
    const startY = lastY;
    const endY = startY + hill * SEG_LEN;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  };

  for (const [enter, hold, leave, curve, hill] of def.plan) addRoad(enter, hold, leave, curve, hill);

  // Flatten the seam so the loop joins smoothly: ease the last hill back to 0.
  const seam = 30;
  for (let i = 0; i < seam; i++) {
    const seg = segments[segments.length - seam + i];
    const t = i / seam;
    seg.p1.y *= 1 - t; seg.p2.y *= 1 - t * 0.98;
  }
  segments[segments.length - 1].p2.y = 0;

  const count = segments.length;
  const length = count * SEG_LEN;

  // Roadside scenery: both verges, denser near the start/festival straight.
  for (let i = 0; i < count; i++) {
    const seg = segments[i];
    const festival = i < 40 || i > count - 25;
    const density = festival ? 0.92 : 0.55;
    for (const side of [-1, 1]) {
      if (rng() < density) {
        seg.sprites.push({ kind: pick(rng, def.scenery), offset: side * range(rng, 1.45, 3.4) });
      }
      if (rng() < 0.16) {
        seg.sprites.push({ kind: pick(rng, def.scenery), offset: side * range(rng, 3.4, 4.0) });
      }
    }
    // Bunting poles marching down the festival straight.
    if (festival && i % 6 === 0) {
      seg.sprites.push({ kind: 'bunting', offset: -1.25 });
      seg.sprites.push({ kind: 'bunting', offset: 1.25 });
    }
  }

  // Landmarks at fixed fractions of the lap, alternating sides.
  def.landmarks.forEach((kind, i) => {
    const at = Math.floor(count * (0.08 + i * 0.23)) % count;
    segments[at].sprites.push({ kind, offset: (i % 2 === 0 ? -1 : 1) * 3.85 });
    segments[(at + 2) % count].sprites.push({ kind: 'sign', offset: (i % 2 === 0 ? 1 : -1) * 1.7 });
  });

  // Item-box rows: three floating boxes across the road, roughly every 30 segments.
  let nextRow = 34;
  while (nextRow < count - 12) {
    for (const offset of [-0.55, 0, 0.55]) {
      segments[nextRow].boxes.push({ offset, taken: false, respawn: 0 });
    }
    nextRow += 26 + Math.floor(rng() * 10);
  }
  // Boost pads on gentle straights: a chevron pair you can aim for.
  for (let i = 50; i < count - 20; i += 47) {
    if (Math.abs(segments[i].curve) < 1.6) {
      segments[i].pads.push({ offset: rng() < 0.5 ? -0.45 : 0.45 });
    }
  }

  // Minimap outline: integrate a heading from the curve of each segment.
  const map = [];
  let heading = -Math.PI / 2, mx = 0, my = 0;
  for (let i = 0; i < count; i += 2) {
    map.push({ x: mx, y: my });
    heading += segments[i].curve * 0.02;
    mx += Math.cos(heading) * 2; my += Math.sin(heading) * 2;
  }
  const xs = map.map((p) => p.x), ys = map.map((p) => p.y);
  const bounds = {
    minX: Math.min(...xs), maxX: Math.max(...xs),
    minY: Math.min(...ys), maxY: Math.max(...ys),
  };

  return {
    def, segments, count, length, map, bounds,
    segmentAt(z) {
      const wrapped = ((z % length) + length) % length;
      return segments[Math.floor(wrapped / SEG_LEN) % count];
    },
    /** Minimap point (0..1 space) for a track position z. */
    mapPoint(z) {
      const t = (((z % length) + length) % length) / length;
      const p = map[Math.floor(t * map.length) % map.length];
      return {
        x: (p.x - bounds.minX) / Math.max(1, bounds.maxX - bounds.minX),
        y: (p.y - bounds.minY) / Math.max(1, bounds.maxY - bounds.minY),
      };
    },
    resetPickups() {
      for (const seg of segments) {
        seg.bananas.length = 0;
        for (const box of seg.boxes) { box.taken = false; box.respawn = 0; }
      }
    },
  };
}

export { clamp };
