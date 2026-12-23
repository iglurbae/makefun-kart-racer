// Headless race-logic tests: node --test test/
// The simulation is pure (seeded RNG, no DOM), so whole races run here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, STEP, MAX_SPEED, SEG_LEN } from '../game/src/config.js';
import { buildTrack } from '../game/src/track.js';
import { Race } from '../game/src/race.js';

const freshRace = (trackIdx = 0, seed = 1) => new Race(buildTrack(TRACKS[trackIdx], seed), seed);
const autopilot = (race) => {
  const p = race.player;
  const curve = race.curveAhead(p, 18);
  const targetX = Math.max(-0.75, Math.min(0.75, -Math.sign(curve) * Math.min(0.6, Math.abs(curve) * 0.13)));
  return {
    up: true, down: false,
    drift: Math.abs(curve) >= 3.6 && p.speed > MAX_SPEED * 0.55,
    left: p.x > targetX + 0.08, right: p.x < targetX - 0.08,
    item: !!p.item && race.time > 6,
  };
};
const run = (race, seconds, inputFn = autopilot) => {
  const events = [];
  for (let t = 0; t < seconds; t += STEP) events.push(...race.step(STEP, inputFn(race)));
  return events;
};

test('all 3 tracks build with item boxes, boost pads, scenery and a minimap', () => {
  for (const def of TRACKS) {
    const track = buildTrack(def, 1);
    assert.ok(track.count > 250, `${def.id} has ${track.count} segments`);
    assert.ok(track.segments.some((s) => s.boxes.length === 3), `${def.id} item rows`);
    assert.ok(track.segments.some((s) => s.pads.length > 0), `${def.id} boost pads`);
    assert.ok(track.segments.some((s) => s.sprites.some((sp) => def.landmarks.includes(sp.kind))), `${def.id} landmarks`);
    const p = track.mapPoint(track.length / 3);
    assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1, `${def.id} minimap point in range`);
  }
});

test('grid: 8 karts, player 6th, countdown gates the launch', () => {
  const race = freshRace();
  assert.equal(race.karts.length, 8);
  assert.equal(race.player.place, 6);
  assert.equal(race.phase, 'countdown');
  run(race, 2, () => ({ up: true }));
  assert.equal(race.player.speed, 0, 'no launch during countdown');
  run(race, 2, () => ({ up: true }));
  assert.equal(race.phase, 'racing');
  assert.ok(race.player.speed > 0, 'launched after GO');
});

test('a full race finishes: 3 laps, lap times, best lap, podium order', () => {
  const race = freshRace(0, 3);
  let guard = 0;
  while (race.phase !== 'finished' && guard++ < 60 * 300) race.step(STEP, autopilot(race));
  assert.equal(race.phase, 'finished', `finished after ${race.time.toFixed(1)}s`);
  assert.equal(race.player.lapTimes.length, 3);
  assert.ok(race.player.bestLap > 12 && race.player.bestLap < 45, `best lap ${race.player.bestLap}`);
  const results = race.results();
  assert.equal(results.length, 8);
  assert.deepEqual(results.map((r) => r.place), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(race.time > 40 && race.time < 160, `race time ${race.time.toFixed(1)}s is a real 3-lap race`);
});

test('positions follow progress; AI all make progress and use items', () => {
  const race = freshRace(1, 5);
  const events = run(race, 45);
  for (const kart of race.karts) assert.ok(kart.total > race.track.length * 0.7, `${kart.name} progressed`);
  assert.ok(events.some((e) => e.type === 'pickup'), 'item boxes picked up');
  assert.ok(events.some((e) => e.type === 'use'), 'items used');
  const places = race.standings.map((k) => k.place);
  assert.deepEqual(places, [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('drift charge releases into a mini-turbo', () => {
  const race = freshRace(0, 2);
  race.phase = 'racing';
  const p = race.player;
  p.speed = MAX_SPEED * 0.9;
  p.total = race.track.length * 0.3;
  p.z = p.total % race.track.length;
  let boosted = false;
  for (let t = 0; t < 2.2; t += STEP) {
    // weave while drifting so the kart stays on the road, as a player would
    const dir = Math.floor(t / 0.4) % 2 === 0;
    const events = race.step(STEP, { up: true, right: dir, left: !dir, drift: t < 1.5 });
    if (events.some((e) => e.type === 'miniTurbo')) boosted = true;
  }
  assert.ok(boosted, 'mini-turbo fired on drift release');
  assert.ok(p.boost > 0 || p.speed > MAX_SPEED * 0.95);
});

test('items: turbo boosts, banana spins a rival, shield blocks, rocket homes', () => {
  const race = freshRace(0, 4);
  race.phase = 'racing';
  const p = race.player;
  p.speed = MAX_SPEED * 0.8;

  p.item = 'turbo';
  race.useItem(p, []);
  assert.ok(p.boost > 0, 'turbo boost active');

  const rival = race.karts.find((k) => !k.isPlayer);
  rival.total = p.total + SEG_LEN * 6;
  rival.z = ((rival.total % race.track.length) + race.track.length) % race.track.length;
  rival.x = 0.2; rival.speed = MAX_SPEED * 0.8; rival.shield = 0;
  p.item = 'rocket';
  race.useItem(p, []);
  assert.equal(race.rockets.length, 1);
  run(race, 1.2, () => ({ up: true }));
  assert.ok(rival.spin > 0 || race.rockets.length === 0, 'rocket reached the rival');

  // banana: drop one, drive a rival over it
  const race2 = freshRace(0, 4);
  race2.phase = 'racing';
  const dropper = race2.karts[1];
  dropper.item = 'banana';
  dropper.x = 0;
  race2.useItem(dropper, []);
  const victim = race2.karts[2];
  const seg = race2.track.segments.find((s) => s.bananas.length > 0);
  assert.ok(seg, 'banana landed on the road');
  victim.total = seg.index * SEG_LEN;
  victim.z = victim.total;
  victim.x = seg.bananas[0].offset;
  victim.speed = MAX_SPEED * 0.8;
  victim.shield = 0;
  race2.step(STEP, { up: true });
  assert.ok(victim.spin > 0, 'banana spun the victim');

  // shield blocks the spin and is consumed
  const race3 = freshRace(0, 4);
  race3.phase = 'racing';
  const shielded = race3.karts[1];
  shielded.shield = 5;
  const blocked = race3.spinKart(shielded, [], 'banana');
  assert.equal(blocked, false);
  assert.equal(shielded.spin, 0);
  assert.equal(shielded.shield, 0);
});

test('off-road caps speed; item draw favours trailers', () => {
  const race = freshRace(0, 6);
  race.phase = 'racing';
  const p = race.player;
  p.x = 1.8;
  p.speed = MAX_SPEED;
  run(race, 1.5, () => ({ up: true }));
  assert.ok(p.speed < MAX_SPEED * 0.55, `off-road speed capped (${Math.round(p.speed)})`);

  const draws = { leader: {}, trailer: {} };
  for (let i = 0; i < 600; i++) {
    const a = race.drawItem(1); draws.leader[a] = (draws.leader[a] ?? 0) + 1;
    const b = race.drawItem(8); draws.trailer[b] = (draws.trailer[b] ?? 0) + 1;
  }
  assert.equal(draws.leader.rocket ?? 0, 0, 'leader never draws a rocket');
  assert.ok((draws.trailer.rocket ?? 0) > 250, 'trailer draws rockets often');
});

test('standings stay a clean 1-8 permutation and progress never goes backwards', () => {
  // Regression guard added 23 Dec: a duplicated place or a kart losing
  // total progress mid-race would corrupt the HUD standings and podium.
  for (let trackIdx = 0; trackIdx < TRACKS.length; trackIdx++) {
    const race = freshRace(trackIdx, 11 + trackIdx);
    let prevTotals = race.karts.map((k) => k.total);
    for (let t = 0; t < 50; t += STEP) {
      race.step(STEP, autopilot(race));
      if (Math.round(t / STEP) % 60 === 0) {
        assert.deepEqual(
          [...race.standings.map((k) => k.place)].sort((x, y) => x - y),
          [1, 2, 3, 4, 5, 6, 7, 8],
          `${TRACKS[trackIdx].id} places are a permutation at t=${t.toFixed(1)}`,
        );
        race.karts.forEach((k, i) => {
          assert.ok(k.total >= prevTotals[i] - 1e-9, `${k.name} progress monotonic`);
        });
        prevTotals = race.karts.map((k) => k.total);
      }
    }
    assert.ok(race.player.lap >= 2, `${TRACKS[trackIdx].id} player reached lap 2+ in 50s`);
  }
});

test('deterministic: same seed, same race', () => {
  const a = freshRace(2, 9);
  const b = freshRace(2, 9);
  run(a, 30);
  run(b, 30);
  assert.equal(a.player.total, b.player.total);
  assert.deepEqual(a.standings.map((k) => k.name), b.standings.map((k) => k.name));
});
