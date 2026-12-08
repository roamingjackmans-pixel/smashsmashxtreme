// The courses. Each is generated from its seed (game/track.ts) and dressed by its theme (render/world.ts and
// render/themes.ts): three mountains, then five themed runs (a city, a desert, fast food, anime, and the mega jumps).

export interface Theme {
  skyTop: number;
  skyBottom: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  sun: number;
  sunDir: [number, number, number];
  ambient: number;
  ground: number;
  snow: number;
  snowShade: number;
  accent: number;
  accent2: number;
  /** what grows / glows beside the course */
  decor: 'pines' | 'ice' | 'lava' | 'city' | 'anime' | 'food' | 'desert';
  /** what you ride on (default snow) */
  surface?: 'snow' | 'sand';
  /** colour of the rocks and cliffs */
  rock?: number;
  /** what drifts down around you instead of snow: a colour, or 'sprinkles' */
  fall?: number | 'sprinkles';
  /** cloud tint */
  cloud?: number;
  /** the names on the banners beside the course */
  sponsors?: string[];
  stars: boolean;
  aurora: boolean;
  embers: boolean;
  snowfall: number;
}

export interface Course {
  id: string;
  name: string;
  tagline: string;
  seed: number;
  length: number;
  /** how hard it twists (0-1) */
  twist: number;
  /** base downhill grade */
  grade: number;
  /** golds (all riders together) before it opens */
  unlock: number;
  /** showoff medal scores: bronze, silver, gold */
  showoff: [number, number, number];
  /** seconds on the Showoff clock */
  showoffTime: number;
  /** how good the bots are here (0 easiest) */
  tier: number;
  /** 'mega': a few enormous jumps, with sky rails after them that only a rider with Air 7.5+ can land on */
  layout?: 'normal' | 'mega';
  /** which soundtrack */
  song: number;
  theme: Theme;
}

export const COURSES: Course[] = [
  {
    id: 'sunpeak',
    name: 'Sunpeak Summit',
    tagline: 'Bluebird skies, fresh corduroy, and a lot of pine trees to miss.',
    seed: 1337,
    length: 7800,
    twist: 0.45,
    grade: 0.2,
    unlock: 0,
    showoff: [135000, 255000, 415000],
    showoffTime: 480,
    tier: 0,
    song: 0,
    theme: {
      skyTop: 0x1d6fe0,
      skyBottom: 0xbfe6ff,
      fog: 0xcfe9ff,
      fogNear: 120,
      fogFar: 620,
      sun: 0xfff3dc,
      sunDir: [0.4, 0.8, -0.35],
      ambient: 0x9ec9ff,
      ground: 0xe9f3ff,
      snow: 0xffffff,
      snowShade: 0xc7dcf5,
      accent: 0xff3b6b,
      accent2: 0x2ee6ff,
      decor: 'pines',
      stars: false,
      aurora: false,
      embers: false,
      snowfall: 0.25,
    },
  },
  {
    id: 'aurora',
    name: 'Aurora Abyss',
    tagline: 'Night run down a glacier under the northern lights. The ice glows. So do the rails.',
    seed: 90210,
    length: 9000,
    twist: 0.6,
    grade: 0.22,
    unlock: 2,
    showoff: [180000, 345000, 560000],
    showoffTime: 540,
    tier: 1,
    song: 1,
    theme: {
      skyTop: 0x050a24,
      skyBottom: 0x1b2f6b,
      fog: 0x14224f,
      fogNear: 90,
      fogFar: 480,
      sun: 0x9fb8ff,
      sunDir: [-0.3, 0.7, 0.4],
      ambient: 0x4a5fa8,
      ground: 0xb8d4ff,
      snow: 0xdbe9ff,
      snowShade: 0x7f9fdc,
      accent: 0x3dffb5,
      accent2: 0xc84dff,
      decor: 'ice',
      stars: true,
      aurora: true,
      embers: false,
      snowfall: 0.6,
    },
  },
  {
    id: 'magma',
    name: 'Magma Mountain',
    tagline: 'Snow on a live volcano at sunset. Do not touch the orange bits.',
    seed: 4242,
    length: 9900,
    twist: 0.7,
    grade: 0.24,
    unlock: 5,
    showoff: [210000, 410000, 660000],
    showoffTime: 585,
    tier: 2,
    song: 2,
    theme: {
      skyTop: 0x3a0d3f,
      skyBottom: 0xff8a3d,
      fog: 0xb4535a,
      fogNear: 100,
      fogFar: 520,
      sun: 0xffb27a,
      sunDir: [0.2, 0.35, -0.9],
      ambient: 0xb06a7a,
      ground: 0xf2d6d6,
      snow: 0xfff0ea,
      snowShade: 0xc79aa8,
      accent: 0xff5a00,
      accent2: 0xffe14d,
      decor: 'lava',
      stars: false,
      aurora: false,
      embers: true,
      snowfall: 0,
    },
  },
  {
    id: 'metroplex',
    name: 'Neon Metroplex',
    tagline: 'Downtown after a blizzard. Skyscrapers, streetlights, and a whole city watching.',
    seed: 7171,
    length: 8400,
    twist: 0.5,
    grade: 0.21,
    unlock: 1,
    showoff: [140000, 275000, 440000],
    showoffTime: 510,
    tier: 0.6,
    song: 4,
    theme: {
      skyTop: 0x170b3b,
      skyBottom: 0xff7a59,
      fog: 0x5a3a72,
      fogNear: 110,
      fogFar: 560,
      sun: 0xffc59a,
      sunDir: [-0.5, 0.28, -0.8],
      ambient: 0x8c7ad0,
      ground: 0x9aa2b8,
      snow: 0xf2f4ff,
      snowShade: 0xaab0d6,
      accent: 0xff2bd6,
      accent2: 0x2bf0ff,
      decor: 'city',
      rock: 0x585c6e,
      cloud: 0xffa9c8,
      stars: true,
      aurora: false,
      embers: false,
      snowfall: 0.35,
      sponsors: ['NEON NOODLE', 'MEGAMART', 'SKYLINE FM', 'BYTE BANK', 'METRO PULSE', 'GRID TAXI', 'CITY SMASH', 'NIGHT OWL'],
    },
  },
  {
    id: 'dunes',
    name: 'Sunscorch Dunes',
    tagline: 'No snow at all. Board the sand between cactus and canyon walls under a blazing sun.',
    seed: 2468,
    length: 8700,
    twist: 0.55,
    grade: 0.21,
    unlock: 2,
    showoff: [165000, 320000, 520000],
    showoffTime: 525,
    tier: 1,
    song: 5,
    theme: {
      skyTop: 0x2f8fe0,
      skyBottom: 0xffe2a8,
      fog: 0xf2d29c,
      fogNear: 130,
      fogFar: 640,
      sun: 0xfff2c4,
      sunDir: [0.25, 0.9, -0.3],
      ambient: 0xffd59a,
      ground: 0xe0a868,
      snow: 0xf4cf8e,
      snowShade: 0xc98f52,
      accent: 0xff6a2b,
      accent2: 0x18c6b4,
      decor: 'desert',
      surface: 'sand',
      rock: 0xb4573a,
      fall: 0xe8c48a,
      cloud: 0xfff3dc,
      stars: false,
      aurora: false,
      embers: false,
      snowfall: 0.12,
      sponsors: ['CACTUS COOLER', 'SAND SHARK', 'MIRAGE', 'DUNE BUGGY', 'SUNBURN', 'NO SHADE', 'HOT ROCKS', 'XTREME!'],
    },
  },
  {
    id: 'drivethru',
    name: 'Drive-Thru Drop',
    tagline: 'A mountain of soft serve through the fast-food strip. Giant burgers. Fries the size of trees.',
    seed: 5150,
    length: 9000,
    twist: 0.55,
    grade: 0.22,
    unlock: 3,
    showoff: [185000, 360000, 580000],
    showoffTime: 540,
    tier: 1.4,
    song: 6,
    theme: {
      skyTop: 0x3aa0ff,
      skyBottom: 0xfff0c8,
      fog: 0xffe7c2,
      fogNear: 120,
      fogFar: 600,
      sun: 0xfff6d8,
      sunDir: [0.35, 0.85, -0.4],
      ambient: 0xfff1e2,
      ground: 0xffe9c4,
      snow: 0xfffaf0,
      snowShade: 0xf0d6b0,
      accent: 0xe8222b,
      accent2: 0xffc414,
      decor: 'food',
      rock: 0x9a5a2a,
      fall: 'sprinkles',
      stars: false,
      aurora: false,
      embers: false,
      snowfall: 0.3,
      sponsors: ['MEGA MUNCH', 'CLUCK SHACK', 'TACO TWISTER', 'SLICE PALACE', 'DONUT DYNASTY', 'SPUD STOP', 'NOODLE NOW', 'SHAKE SHAFT'],
    },
  },
  {
    id: 'sakura',
    name: 'Sakura Starfall',
    tagline: 'Pastel skies, blossom petals, shrine gates and giant robots. Everything is anime.',
    seed: 3939,
    length: 9300,
    twist: 0.62,
    grade: 0.23,
    unlock: 4,
    showoff: [200000, 385000, 620000],
    showoffTime: 555,
    tier: 1.8,
    song: 7,
    theme: {
      skyTop: 0x7fb8ff,
      skyBottom: 0xffd0e8,
      fog: 0xffdcee,
      fogNear: 120,
      fogFar: 600,
      sun: 0xfff8e0,
      sunDir: [-0.3, 0.32, 0.9],
      ambient: 0xffc6e4,
      ground: 0xfde8f2,
      snow: 0xfffbfe,
      snowShade: 0xe7c2dc,
      accent: 0xff3d8b,
      accent2: 0x5ce1ff,
      decor: 'anime',
      rock: 0x8a7ab8,
      fall: 0xff9cc8,
      cloud: 0xffffff,
      stars: false,
      aurora: false,
      embers: false,
      snowfall: 0.7,
      sponsors: ['すごい!!', 'SMASH☆SMASH', 'がんばれ!', 'ドキドキ', 'KIRA KIRA', 'スピード!', 'NYAA~', 'XTREME☆'],
    },
  },
  {
    id: 'megaramp',
    name: 'Megaramp Mayhem',
    tagline: 'Jumps the size of buildings. Air 7.5 or better and you can stick the sky rails on the way down.',
    seed: 8080,
    length: 8100,
    twist: 0.4,
    grade: 0.22,
    unlock: 6,
    showoff: [320000, 620000, 1000000],
    showoffTime: 495,
    tier: 2.2,
    song: 8,
    layout: 'mega',
    theme: {
      skyTop: 0x0a5fd6,
      skyBottom: 0xd8f1ff,
      fog: 0xd8ecff,
      fogNear: 150,
      fogFar: 700,
      sun: 0xffffff,
      sunDir: [0.3, 0.75, -0.5],
      ambient: 0xa8d0ff,
      ground: 0xeaf4ff,
      snow: 0xffffff,
      snowShade: 0xbcd4f0,
      accent: 0xff7a00,
      accent2: 0xffd400,
      decor: 'pines',
      stars: false,
      aurora: false,
      embers: false,
      snowfall: 0,
      sponsors: ['MEGA AIR', 'SEND IT', 'NO BRAKES', 'HUCK FEST', 'SKY RAIL', 'GRAVITY? NO', 'BIG AIR', 'XTREME!'],
    },
  },
];

export const courseById = (id: string): Course => COURSES.find((c) => c.id === id) ?? COURSES[0];
export type EventKind = 'race' | 'showoff' | 'carnage';
