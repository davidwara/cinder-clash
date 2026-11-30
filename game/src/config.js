// CINDER CLASH — tuning constants. Everything the fight reads lives here: the arena, the
// two fighters' bodies and colours, and the round rules. Numbers are logical pixels and
// frames at 60 Hz; the canvas is scaled to the window, never the other way round.

export const WIDTH = 1280;
export const HEIGHT = 720;
export const STEP = 1 / 60;

/** The stone floor line both fighters stand on, and the ring they are kept inside. */
export const GROUND = 596;
export const RING_LEFT = 214;
export const RING_RIGHT = 1066;

export const ROUND_FRAMES = 60 * 60; // a 60-second round
export const ROUNDS_TO_WIN = 2;
export const METER_COST = 50;
export const MAX_METER = 100;

/** Simple gravity for jumps, knock-ups and knockdowns. */
export const GRAVITY = 0.64;

/**
 * The two fighters. `power` scales damage, `reach` scales every attack's horizontal
 * distance, `speed` is the walk step per frame and `dash` the dash speed per frame.
 * Cinder is broad, slow, long and heavy; Rime is lean, fast, short and light.
 */
export const FIGHTERS = {
  cinder: {
    key: 'cinder',
    name: 'CINDER',
    epithet: 'EMBER KNIGHT',
    hp: 112,
    speed: 3.1,
    jump: 13.4,
    dash: 11.6,
    dashFrames: 12,
    power: 1.16,
    reach: 1.0,
    bodyW: 60,
    bodyH: 116,
    art: 1.38,
    weight: 1,
    colors: {
      plate: '#7c2a19',
      plateDark: '#4a1a14',
      steel: '#3b3138',
      steelLight: '#6b5a63',
      trim: '#ff8a3d',
      trimHot: '#ffd08a',
      cloth: '#241a22',
      eye: '#ffd479',
      blade: '#c6ced9',
      bladeEdge: '#ff9a4a',
      spark: '#ffb04a',
      bar: '#ff7a2f',
      gauge: '#ffb347',
    },
  },
  rime: {
    key: 'rime',
    name: 'RIME',
    epithet: 'FROST DUELIST',
    hp: 100,
    speed: 4.5,
    jump: 14.6,
    dash: 17.2,
    dashFrames: 9,
    power: 0.96,
    reach: 0.86,
    bodyW: 46,
    bodyH: 110,
    art: 1.42,
    weight: 1.35,
    colors: {
      plate: '#2b6d8c',
      plateDark: '#173a56',
      steel: '#22304a',
      steelLight: '#4c6f8f',
      trim: '#8fe8ff',
      trimHot: '#e6ffff',
      cloth: '#101d30',
      eye: '#bfffff',
      blade: '#dff8ff',
      bladeEdge: '#7fe3ff',
      spark: '#9be9ff',
      bar: '#3fc6e8',
      gauge: '#8fe8ff',
    },
  },
};

export const FIGHTER_ORDER = ['cinder', 'rime'];

/** Control scheme shown on the title screen and used by the input layer. */
export const CONTROLS = {
  p1: { move: 'A / D', jump: 'W', block: 'S', jab: 'F', heavy: 'G', sweep: 'H', special: 'T' },
  p2: { move: '\u2190 / \u2192', jump: '\u2191', block: '\u2193', jab: ',', heavy: '.', sweep: '/', special: 'M' },
};
