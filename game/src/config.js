// Harborlight Grand Prix — every tuning number, racer, item and track in one place.
// The playfield is a fixed 1280x720 logical canvas; the renderer scales it to the
// window, so no rule depends on the screen size. No libraries, no network: plain
// canvas 2D, procedural art and procedural WebAudio, all from files under game/.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;               // fixed simulation step (seconds)
export const LAPS = 3;
export const RACER_COUNT = 8;             // you + 7 named AI rivals

// --- pseudo-3D road geometry (world units) ---------------------------------
export const SEG_LEN = 200;               // length of one road segment
export const RUMBLE = 3;                  // segments per red/white rumble band
export const ROAD_HALF = 2100;            // half the road width
export const CAMERA_H = 1150;             // camera height above the road
export const CAMERA_DEPTH = 0.84;         // 1 / tan(fov/2)
export const PLAYER_Z = CAMERA_H * CAMERA_DEPTH;
export const DRAW_DIST = 110;             // segments drawn ahead
export const FOG_DENSITY = 4.2;

// --- kart physics ------------------------------------------------------------
export const MAX_SPEED = 8600;            // world units / second (~132 km/h shown, ~19s laps)
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED / 1.1;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_MAX = MAX_SPEED / 3.4;
export const OFFROAD_DECEL = -MAX_SPEED / 1.4;
export const CENTRIFUGAL = 0.31;          // how hard curves push you outward
export const STEER_RATE = 2.35;           // lateral units / second at full speed
export const DRIFT_STEER = 3.4;           // lateral rate while drifting
export const DRIFT_CHARGE_TIME = 1.15;    // seconds of drift to earn a mini-turbo
export const TURBO_TIME = 1.6;            // item turbo duration
export const MINI_TURBO_TIME = 0.85;      // drift-release boost duration
export const BOOST_MULT = 1.42;
export const SHIELD_TIME = 7;
export const SPIN_TIME = 1.5;
export const COUNTDOWN = 3.6;             // 3, 2, 1, GO!

export const kmh = (speed) => Math.round((speed / MAX_SPEED) * 132);

// --- the eight racers ---------------------------------------------------------
// skill: top-speed fraction; aggression: how eagerly they use items / change line.
export const RACERS = [
  { name: 'You',      kart: '#ffcf3f', suit: '#e63946', helmet: '#ffffff', skill: 1.0,   aggression: 0 },
  { name: 'Marina',   kart: '#2ec4b6', suit: '#0b7285', helmet: '#ffd43b', skill: 0.985, aggression: 0.8 },
  { name: 'Captain Ryo', kart: '#4361ee', suit: '#f8f9fa', helmet: '#e63946', skill: 0.972, aggression: 0.6 },
  { name: 'Pippa',    kart: '#ff70a6', suit: '#70d6ff', helmet: '#ff70a6', skill: 0.965, aggression: 0.9 },
  { name: 'Old Salty', kart: '#8ac926', suit: '#6a4c93', helmet: '#f4f1de', skill: 0.955, aggression: 0.4 },
  { name: 'Ziggy',    kart: '#ff9770', suit: '#1982c4', helmet: '#22223b', skill: 0.948, aggression: 1.0 },
  { name: 'Noor',     kart: '#9b5de5', suit: '#00f5d4', helmet: '#fee440', skill: 0.94,  aggression: 0.7 },
  { name: 'Barnaby',  kart: '#f15bb5', suit: '#fee440', helmet: '#00bbf9', skill: 0.93,  aggression: 0.5 },
];

// --- items --------------------------------------------------------------------
// Granted by driving through a floating item box. The draw is weighted by race
// position: leaders mostly get bananas, the back of the pack gets rockets.
export const ITEMS = {
  turbo:  { label: 'Turbo',  icon: '»', color: '#ff8500', blurb: 'Big speed burst' },
  banana: { label: 'Banana', icon: '◠', color: '#ffd60a', blurb: 'Drop a peel behind you' },
  shield: { label: 'Shield', icon: '⬡', color: '#4cc9f0', blurb: '7s bubble: no spins' },
  rocket: { label: 'Rocket', icon: '➤', color: '#ef476f', blurb: 'Homes on the kart ahead' },
};
export const ITEM_TABLE = [ // [position 1..8][item] -> weight
  { banana: 55, shield: 25, turbo: 20, rocket: 0 },
  { banana: 40, shield: 25, turbo: 30, rocket: 5 },
  { banana: 25, shield: 20, turbo: 40, rocket: 15 },
  { banana: 15, shield: 15, turbo: 40, rocket: 30 },
  { banana: 10, shield: 15, turbo: 40, rocket: 35 },
  { banana: 5,  shield: 10, turbo: 40, rocket: 45 },
  { banana: 0,  shield: 10, turbo: 35, rocket: 55 },
  { banana: 0,  shield: 5,  turbo: 30, rocket: 65 },
];

// --- the three festival tracks -------------------------------------------------
// plan: [enter, hold, leave, curve, hill] pieces, curve -6..6, hill in world units.
// palette drives sky/sea/land/road; scenery lists the sprite kinds sprinkled roadside.
export const TRACKS = [
  {
    id: 'harbor', name: 'Harborlight Loop', place: 'Sunny harbour festival',
    laps: LAPS, difficulty: '★☆☆', lengthKm: '2.4 km',
    palette: {
      skyTop: '#3fa9e0', skyMid: '#8fd4f2', skyLow: '#dff6ff', sun: '#fff3b0',
      sea: '#1b9aaa', seaDeep: '#117a8b', foam: '#eafcff',
      landA: '#7ec850', landB: '#74bd47', sand: '#f6e2a8',
      roadA: '#5b6470', roadB: '#565f6a', rumbleA: '#e63946', rumbleB: '#ffffff',
      lane: '#ffffff', fog: '#cfeefb', hillFar: '#5aa469', hillNear: '#3e8e5a',
    },
    scenery: ['palm', 'stall', 'umbrella', 'buoy', 'sign', 'lamp', 'crate', 'balloon-pole'],
    landmarks: ['lighthouse', 'ferris', 'boat', 'grandstand'],
    plan: [
      [25, 25, 25, 0, 0], [30, 30, 30, 2, 18], [25, 25, 25, -3, -10],
      [20, 20, 20, 0, 26], [35, 35, 35, 4, 0], [25, 25, 25, -2, -22],
      [30, 30, 30, 0, 0], [25, 25, 25, 3, 14], [20, 20, 20, -4, 0],
      [30, 30, 30, 1, -14], [25, 25, 25, 0, 0],
    ],
  },
  {
    id: 'dunes', name: 'Sunset Dunes', place: 'Golden-hour beach run',
    laps: LAPS, difficulty: '★★☆', lengthKm: '2.9 km',
    palette: {
      skyTop: '#5e60ce', skyMid: '#ff9770', skyLow: '#ffd6a5', sun: '#ffea00',
      sea: '#2a9d8f', seaDeep: '#1d7874', foam: '#fff3e2',
      landA: '#f4d58d', landB: '#eec97e', sand: '#ffe9b8',
      roadA: '#6d6875', roadB: '#665f6e', rumbleA: '#ff6b35', rumbleB: '#fff8ec',
      lane: '#ffe9b8', fog: '#ffd6a5', hillFar: '#e07a5f', hillNear: '#c65d3b',
    },
    scenery: ['palm', 'cactus', 'umbrella', 'sign', 'lamp', 'crate', 'stall', 'buoy'],
    landmarks: ['lighthouse', 'boat', 'grandstand', 'balloon-pole'],
    plan: [
      [25, 25, 25, 0, 0], [35, 35, 35, -3, 30], [25, 25, 25, 4, -18],
      [20, 20, 20, 0, 40], [30, 30, 30, -5, 0], [35, 35, 35, 2, -30],
      [25, 25, 25, 5, 12], [30, 30, 30, -2, 0], [20, 20, 20, 0, -20],
      [35, 35, 35, 3, 22], [25, 25, 25, -1, 0],
    ],
  },
  {
    id: 'pier', name: 'Neon Pier Nights', place: 'Boardwalk under the lights',
    laps: LAPS, difficulty: '★★★', lengthKm: '3.3 km',
    palette: {
      skyTop: '#1d3557', skyMid: '#457b9d', skyLow: '#a8dadc', sun: '#f1faee',
      sea: '#14506e', seaDeep: '#0d3a54', foam: '#bfe9ff',
      landA: '#8a6d4b', landB: '#7d6242', sand: '#a98a5f',
      roadA: '#3d405b', roadB: '#383b53', rumbleA: '#f72585', rumbleB: '#4cc9f0',
      lane: '#caf0f8', fog: '#457b9d', hillFar: '#2a4d69', hillNear: '#1d3557',
    },
    scenery: ['lamp', 'stall', 'sign', 'crate', 'balloon-pole', 'palm', 'buoy', 'umbrella'],
    landmarks: ['ferris', 'lighthouse', 'grandstand', 'boat'],
    plan: [
      [25, 25, 25, 0, 0], [30, 30, 30, 5, 12], [25, 25, 25, -5, 0],
      [20, 20, 20, 3, 34], [35, 35, 35, -4, -16], [25, 25, 25, 6, 0],
      [30, 30, 30, -3, 24], [25, 25, 25, 2, -28], [20, 20, 20, -6, 0],
      [35, 35, 35, 4, 10], [25, 25, 25, 0, 0],
    ],
  },
];

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'harborlight-gp.best';
