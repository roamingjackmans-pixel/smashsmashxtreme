// The three mountains. Each is generated from its seed (game/track.ts) and dressed by its theme (render/world.ts).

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
  decor: 'pines' | 'ice' | 'lava';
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
    showoff: [30000, 60000, 102000],
    showoffTime: 480,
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
    showoff: [42000, 81000, 132000],
    showoffTime: 540,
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
    showoff: [48000, 96000, 150000],
    showoffTime: 585,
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
];

export const courseById = (id: string): Course => COURSES.find((c) => c.id === id) ?? COURSES[0];
export type EventKind = 'race' | 'showoff';
