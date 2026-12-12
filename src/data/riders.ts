// The cast: five snowboarders and five skiers, all original. Stats run 1-10 and are deliberately lopsided so each
// rider plays differently (a tank that wins races but can't trick, a floaty trickster who loses every drag race...).

export type Discipline = 'board' | 'ski';
export type StatKey = 'speed' | 'edge' | 'air' | 'tricks' | 'stability' | 'boost';
export type Stats = Record<StatKey, number>;

export const STAT_KEYS: StatKey[] = ['speed', 'edge', 'air', 'tricks', 'stability', 'boost'];
export const STAT_NAMES: Record<StatKey, string> = {
  speed: 'Speed',
  edge: 'Edging',
  air: 'Air',
  tricks: 'Tricks',
  stability: 'Stability',
  boost: 'Boost',
};

export type Hair = 'beanie' | 'helmet' | 'mohawk' | 'afro' | 'pony' | 'buzz' | 'bun' | 'cap';

export interface Outfit {
  name: string;
  jacket: number;
  pants: number;
  accent: number;
  hat: Hair;
  hatColor: number;
  /** how it is earned (shown in the Locker) */
  need: { kind: 'free' } | { kind: 'golds'; n: number } | { kind: 'book'; pct: number } | { kind: 'allGold' };
}

/**
 * Every rider has six Ubers, in button order: X + L1, R1, L2, R2, then the long two, L1+L2 and R1+R2 (UBER_BUTTONS).
 * In all of them the board or skis come off the feet for something daft, and must be back on before the landing.
 */
export type UberAnim = 'boardSpin' | 'helicopter' | 'superman' | 'guitar' | 'splits' | 'moonwalk' | 'handstand' | 'cannonball' | 'tornado' | 'surfer' | 'mayhem' | 'pogo' | 'carpet' | 'bronco' | 'jumprope' | 'lasso' | 'angel' | 'paddle' | 'drummer' | 'headspin' | 'baton' | 'rowboat' | 'rocket';
export const UBER_BUTTONS = ['L1', 'R1', 'L2', 'R2', 'L1+L2', 'R1+R2', 'L2+R2'];
/** grab bits for each Uber slot (see data/tricks.ts) */
export const UBER_BITS = [1, 2, 4, 8, 5, 10, 12];
export interface Uber {
  name: string;
  /** which animation it uses (render/riderModel.ts) */
  anim: UberAnim;
  points: number;
  /** seconds it takes; landing earlier is a wipeout */
  time: number;
  /** where it sits in the rider's own list (set when the player has put their Ubers on other buttons) */
  ix?: number;
  /** a Store Uber's id (any rider can do it once it is bought) */
  id?: string;
}

/**
 * Uber tricks from the Store: bought once, then any rider can put them on a button of their kind (the quick four,
 * the long two, or the crazy one). Worth the same as the riders' own Ubers of that kind: new moves, not more points.
 */
export interface ShopUber extends Uber {
  id: string;
  /** 0 quick (L1 R1 L2 R2), 1 long (L1+L2, R1+R2), 2 crazy (L2+R2) */
  tier: number;
  price: number;
  blurb: string;
}
export const SHOP_UBERS: ShopUber[] = [
  // quick (L1 R1 L2 R2)
  { id: 'ub-jumprope', name: 'Jump Rope', anim: 'jumprope', points: 3400, time: 1.35, tier: 0, price: 1000, blurb: 'Swing the gear round you like a skipping rope and hop over it, again and again.' },
  { id: 'ub-lasso', name: 'Lasso', anim: 'lasso', points: 3500, time: 1.35, tier: 0, price: 1250, blurb: 'Whirl the gear round overhead by one end like a cowboy\'s lasso, bow-legged and yee-hawing.' },
  { id: 'ub-pogo', name: 'Pogo Stick', anim: 'pogo', points: 3600, time: 1.38, tier: 0, price: 1500, blurb: 'Stand the gear on end and boing about on it like a pogo stick.' },
  { id: 'ub-angel', name: 'Snow Angel', anim: 'angel', points: 3300, time: 1.33, tier: 0, price: 1750, blurb: 'Lie back on the air with the gear under you and sweep your arms and legs like a snow angel.' },
  { id: 'ub-paddle', name: 'Paddle Out', anim: 'paddle', points: 3700, time: 1.4, tier: 0, price: 2000, blurb: 'Belly down on your gear like a surfboard, paddling hard for the next wave.' },
  { id: 'ub-drummer', name: 'Air Drummer', anim: 'drummer', points: 3800, time: 1.42, tier: 0, price: 2500, blurb: 'Hold the gear out like a drum kit and hammer out a solo, head banging, foot on the kick.' },
  // long (L1+L2, R1+R2)
  { id: 'ub-rowboat', name: 'Rowboat', anim: 'rowboat', points: 5900, time: 2.05, tier: 1, price: 2750, blurb: 'Sit back and paddle the gear like a canoe oar, stroke after stroke, side to side.' },
  { id: 'ub-headspin', name: 'Headspin', anim: 'headspin', points: 6400, time: 2.15, tier: 1, price: 3000, blurb: 'Flip upside down and spin on your head like a breakdancer, the gear whirling on your feet.' },
  { id: 'ub-carpet', name: 'Magic Carpet', anim: 'carpet', points: 6200, time: 2.1, tier: 1, price: 3500, blurb: 'Sit on your gear like a flying carpet and float round in a lazy circle, waving to the crowd.' },
  { id: 'ub-baton', name: 'Baton Twirl', anim: 'baton', points: 6000, time: 2.08, tier: 1, price: 4000, blurb: 'High-step like a majorette, twirl the gear like a baton, fling it sky high, pirouette and catch.' },
  // crazy (L2+R2)
  { id: 'ub-bronco', name: 'Bucking Bronco', anim: 'bronco', points: 12000, time: 2.5, tier: 2, price: 6500, blurb: 'Ride your gear like a wild horse: it bucks, spins and throws you clean over it.' },
  { id: 'ub-rocket', name: 'Rocket Ride', anim: 'rocket', points: 12000, time: 2.5, tier: 2, price: 7500, blurb: 'Straddle the gear like a rocket and blast through two loop-the-loops and a barrel roll, fist first.' },
];
export const shopUber = (id: string | undefined): ShopUber | undefined => (id ? SHOP_UBERS.find((u) => u.id === id) : undefined);
/** what a button does: one of the rider's own Ubers (its index) or a Store Uber (its id) */
export type UberPick = number | string;

/**
 * Which Uber each button does: order[slot] is an index into the rider's own list, or a Store Uber's id. Ubers only
 * go on buttons of their kind (the four quick ones among L1 R1 L2 R2, the two long ones between L1+L2 and R1+R2, the
 * crazy one on L2+R2), each once. A kind that breaks that is put back in the usual order.
 */
export const UBER_TIERS = [[0, 1, 2, 3], [4, 5], [6]];
export function cleanUberOrder(order: UberPick[] | undefined): UberPick[] {
  const out: UberPick[] = [0, 1, 2, 3, 4, 5, 6];
  if (!order) return out;
  UBER_TIERS.forEach((tier, k) => {
    const got = tier.map((s) => order[s]);
    const fits = (v: UberPick) => (typeof v === 'number' ? tier.includes(v) : shopUber(v)?.tier === k);
    if (got.every(fits) && new Set(got).size === tier.length) tier.forEach((s, i) => (out[s] = got[i]));
  });
  return out;
}
/** a rider with their Ubers on the buttons the player chose (their own keep their index, for the Trick Book) */
export function withUberOrder(r: Rider, order: UberPick[] | undefined): Rider {
  const o = cleanUberOrder(order);
  if (o.every((v, i) => v === i)) return r;
  const one = (v: UberPick): Uber | undefined => {
    if (typeof v === 'number') return r.ubers[v] && { ...r.ubers[v], ix: v };
    const u = shopUber(v);
    return u && { name: u.name, anim: u.anim, points: u.points, time: u.time, id: u.id };
  };
  return { ...r, ubers: o.map(one).filter(Boolean) as Uber[] };
}

export interface Rider {
  id: string;
  name: string;
  nick: string;
  from: string;
  discipline: Discipline;
  stats: Stats;
  skin: number;
  hair: number;
  /** body build: 0.9 small .. 1.15 big */
  build: number;
  bio: string;
  /** a line shouted when landing an Uber or winning */
  shout: string;
  outfits: Outfit[];
  ubers: Uber[];
  /** golds (all riders together) needed before this rider can be picked; 0 = from the start */
  unlock: number;
}

const o = (name: string, jacket: number, pants: number, accent: number, hat: Hair, hatColor: number, need: Outfit['need']): Outfit => ({ name, jacket, pants, accent, hat, hatColor, need });

export const RIDERS: Rider[] = [
  {
    id: 'roxy',
    name: 'Roxy Vale',
    nick: 'Ricochet',
    from: 'Halifax, Canada',
    discipline: 'board',
    stats: { speed: 4, edge: 6, air: 7, tricks: 10, stability: 3, boost: 5 },
    skin: 0xf1c7a5,
    hair: 0xe0457b,
    build: 0.95,
    bio: 'Skate-park rat turned mountain menace. Spins faster than anyone alive, lands about half of them.',
    shout: 'Too easy!',
    unlock: 0,
    outfits: [
      o('Bubblegum', 0xff4f9a, 0x2a2a3a, 0x42f5e3, 'beanie', 0x42f5e3, { kind: 'free' }),
      o('Arcade', 0x7b2ff7, 0x111122, 0xfff200, 'cap', 0xfff200, { kind: 'golds', n: 2 }),
      o('Glitch', 0x00e0a4, 0xff2d75, 0xffffff, 'helmet', 0x111111, { kind: 'book', pct: 40 }),
      o('Golden Ricochet', 0xffc83d, 0xfff4d0, 0xff4f9a, 'beanie', 0xffc83d, { kind: 'allGold' }),
    ],
    ubers: [
      { name: "Pinball Wizard", anim: 'boardSpin', points: 3200, time: 1.3 },
      { name: "Bubble Pop", anim: 'splits', points: 3500, time: 1.38 },
      { name: "High Score", anim: 'helicopter', points: 3900, time: 1.45 },
      { name: "Ricochet Rodeo", anim: 'guitar', points: 3400, time: 1.35 },
      { name: "Extra Life", anim: 'moonwalk', points: 5800, time: 2.05 },
      { name: "Game Over, Man", anim: 'tornado', points: 6400, time: 2.15 },
    ],
  },
  {
    id: 'brick',
    name: 'Brick Malone',
    nick: 'The Wall',
    from: 'Boston, USA',
    discipline: 'board',
    stats: { speed: 10, edge: 3, air: 3, tricks: 2, stability: 10, boost: 6 },
    skin: 0xd9a07a,
    hair: 0x3b2416,
    build: 1.18,
    bio: 'Ex-linebacker. Goes in a straight line, through whatever is in it. Tricks are for people who brake.',
    shout: 'OUTTA MY WAY!',
    unlock: 0,
    outfits: [
      o('Hi-Vis', 0xff7a00, 0x2b3a55, 0xffffff, 'helmet', 0xff7a00, { kind: 'free' }),
      o('Varsity', 0xb3102a, 0xeeeeee, 0xffd200, 'cap', 0xb3102a, { kind: 'golds', n: 2 }),
      o('Lumberjack', 0xc0392b, 0x3e2b1f, 0x111111, 'beanie', 0x111111, { kind: 'book', pct: 40 }),
      o('Chrome Wall', 0xc9d6df, 0x58697a, 0x00e5ff, 'helmet', 0xeaf6ff, { kind: 'allGold' }),
    ],
    ubers: [
      { name: "Wrecking Ball", anim: 'cannonball', points: 3100, time: 1.35 },
      { name: "Linebacker Lift", anim: 'superman', points: 3500, time: 1.4 },
      { name: "Demolition Day", anim: 'boardSpin', points: 3800, time: 1.45 },
      { name: "Hard Hat", anim: 'handstand', points: 3300, time: 1.33 },
      { name: "Brickhouse", anim: 'surfer', points: 5600, time: 2.05 },
      { name: "Total Teardown", anim: 'helicopter', points: 6300, time: 2.15 },
    ],
  },
  {
    id: 'juno',
    name: 'Juno Sato',
    nick: 'Razor',
    from: 'Sapporo, Japan',
    discipline: 'board',
    stats: { speed: 7, edge: 10, air: 4, tricks: 5, stability: 6, boost: 4 },
    skin: 0xf3d2b3,
    hair: 0x14141c,
    build: 0.92,
    bio: 'Carves a turn so clean the snow files a complaint. Never wastes a metre of the mountain.',
    shout: 'Clean lines only.',
    unlock: 0,
    outfits: [
      o('Ink', 0x1d1d2b, 0xe8e8f0, 0xff3b3b, 'bun', 0x14141c, { kind: 'free' }),
      o('Sakura', 0xffb7d0, 0x3d2a4f, 0xffffff, 'beanie', 0xffffff, { kind: 'golds', n: 2 }),
      o('Neon Kanji', 0x00f0ff, 0x101030, 0xff00c8, 'helmet', 0x101030, { kind: 'book', pct: 40 }),
      o('Katana Gold', 0xf7c548, 0x141414, 0xd62828, 'bun', 0xf7c548, { kind: 'allGold' }),
    ],
    ubers: [
      { name: "Razor Wire", anim: 'splits', points: 3300, time: 1.3 },
      { name: "Paper Crane", anim: 'superman', points: 3700, time: 1.4 },
      { name: "Edge Lord", anim: 'tornado', points: 4000, time: 1.48 },
      { name: "Silent Blade", anim: 'handstand', points: 3500, time: 1.35 },
      { name: "Thousand Cuts", anim: 'boardSpin', points: 5900, time: 2.05 },
      { name: "Origami Storm", anim: 'surfer', points: 6500, time: 2.17 },
    ],
  },
  {
    id: 'dex',
    name: 'Dex Okafor',
    nick: 'Static',
    from: 'Lagos, Nigeria',
    discipline: 'board',
    stats: { speed: 6, edge: 4, air: 6, tricks: 6, stability: 2, boost: 10 },
    skin: 0x6b4430,
    hair: 0x111111,
    build: 1.02,
    bio: 'Runs on energy drinks and pure electricity. His boost meter fills before you finish blinking.',
    shout: 'FULLY CHARGED!',
    unlock: 3,
    outfits: [
      o('Live Wire', 0x2ef2ff, 0x1a1a2e, 0xfff700, 'afro', 0x111111, { kind: 'free' }),
      o('Overclock', 0xff3d00, 0x222222, 0x00ff85, 'cap', 0x00ff85, { kind: 'golds', n: 2 }),
      o('Blackout', 0x0d0d0d, 0x0d0d0d, 0x9dff00, 'helmet', 0x9dff00, { kind: 'book', pct: 40 }),
      o('Lightning Gold', 0xffe100, 0x2b2b2b, 0x2ef2ff, 'afro', 0xffe100, { kind: 'allGold' }),
    ],
    ubers: [
      { name: "Short Circuit", anim: 'helicopter', points: 3300, time: 1.33 },
      { name: "Power Surge", anim: 'boardSpin', points: 3600, time: 1.38 },
      { name: "Static Shock", anim: 'moonwalk', points: 4000, time: 1.48 },
      { name: "Live Wire", anim: 'guitar', points: 3400, time: 1.3 },
      { name: "Overload", anim: 'tornado', points: 5800, time: 2.05 },
      { name: "Thunderclap", anim: 'cannonball', points: 6600, time: 2.15 },
    ],
  },
  {
    id: 'fern',
    name: 'Fern Lindqvist',
    nick: 'Featherweight',
    from: 'Tromsø, Norway',
    discipline: 'board',
    stats: { speed: 3, edge: 5, air: 10, tricks: 8, stability: 4, boost: 4 },
    skin: 0xfbe0cf,
    hair: 0xf2e3a0,
    build: 0.9,
    bio: 'Hangs in the air so long the birds ask for rent. Slowest rider on the mountain, highest rider over it.',
    shout: 'Up here!',
    unlock: 8,
    outfits: [
      o('Northern', 0x7fd3ff, 0xf7f7ff, 0x2a5d9f, 'pony', 0xf2e3a0, { kind: 'free' }),
      o('Fjord', 0x2a5d9f, 0xb6e3ff, 0xffffff, 'beanie', 0xd0f0ff, { kind: 'golds', n: 2 }),
      o('Aurora', 0x8a5cff, 0x18123a, 0x4dffb5, 'helmet', 0x4dffb5, { kind: 'book', pct: 40 }),
      o('Swan', 0xffffff, 0xeef4ff, 0xffc83d, 'pony', 0xffffff, { kind: 'allGold' }),
    ],
    ubers: [
      { name: "Paper Plane", anim: 'superman', points: 3400, time: 1.35 },
      { name: "Snow Angel", anim: 'splits', points: 3700, time: 1.4 },
      { name: "Midnight Sun", anim: 'helicopter', points: 4100, time: 1.5 },
      { name: "Feather Fall", anim: 'handstand', points: 3500, time: 1.33 },
      { name: "Northern Lights", anim: 'surfer', points: 6000, time: 2.1 },
      { name: "Valkyrie", anim: 'tornado', points: 6800, time: 2.2 },
    ],
  },
  {
    id: 'mach',
    name: 'Marco Bellini',
    nick: 'Mach',
    from: 'Cortina, Italy',
    discipline: 'ski',
    stats: { speed: 10, edge: 7, air: 3, tricks: 3, stability: 6, boost: 7 },
    skin: 0xe6b894,
    hair: 0x2a1a12,
    build: 1.0,
    bio: 'Former downhill champion who got bored of gates. Still tucks on every straight out of habit.',
    shout: 'Bellissimo!',
    unlock: 0,
    outfits: [
      o('Tricolore', 0x009246, 0xf1f2f1, 0xce2b37, 'helmet', 0xce2b37, { kind: 'free' }),
      o('Speedsuit', 0xffd400, 0x111111, 0xff2a2a, 'helmet', 0x111111, { kind: 'golds', n: 2 }),
      o('Espresso', 0x4b2e20, 0xd8c3a5, 0xffffff, 'cap', 0x4b2e20, { kind: 'book', pct: 40 }),
      o('Gran Premio', 0xd4af37, 0x1b1b1b, 0xffffff, 'helmet', 0xd4af37, { kind: 'allGold' }),
    ],
    ubers: [
      { name: "Sonic Boom", anim: 'superman', points: 3000, time: 1.3 },
      { name: "Pit Stop", anim: 'cannonball', points: 3300, time: 1.35 },
      { name: "Chequered Flag", anim: 'splits', points: 3700, time: 1.45 },
      { name: "Slipstream", anim: 'helicopter', points: 3500, time: 1.38 },
      { name: "Pole Position", anim: 'surfer', points: 5600, time: 2.03 },
      { name: "Mach Five", anim: 'tornado', points: 6200, time: 2.13 },
    ],
  },
  {
    id: 'priya',
    name: 'Priya Nair',
    nick: 'Pirouette',
    from: 'Bengaluru, India',
    discipline: 'ski',
    stats: { speed: 4, edge: 8, air: 6, tricks: 9, stability: 4, boost: 4 },
    skin: 0xa8714f,
    hair: 0x0f0a08,
    build: 0.93,
    bio: 'Trained as a classical dancer, then discovered skis. Every run is choreography. Every landing is a bow.',
    shout: 'And... scene!',
    unlock: 0,
    outfits: [
      o('Marigold', 0xffa31a, 0x3a1f5c, 0xff3d7f, 'pony', 0x0f0a08, { kind: 'free' }),
      o('Peacock', 0x0aa39a, 0x1b2a6b, 0xffd23f, 'beanie', 0x1b2a6b, { kind: 'golds', n: 2 }),
      o('Ballet', 0xffd6e8, 0xffffff, 0xc77dff, 'bun', 0x0f0a08, { kind: 'book', pct: 40 }),
      o('Prima Gold', 0xffcf33, 0xfff3d6, 0xff3d7f, 'bun', 0xffcf33, { kind: 'allGold' }),
    ],
    ubers: [
      { name: "Grand Jeté", anim: 'splits', points: 3500, time: 1.33 },
      { name: "Pirouette Storm", anim: 'tornado', points: 3900, time: 1.42 },
      { name: "Swan Lake", anim: 'superman', points: 4200, time: 1.5 },
      { name: "Curtain Call", anim: 'guitar', points: 3600, time: 1.35 },
      { name: "Encore", anim: 'moonwalk', points: 6100, time: 2.08 },
      { name: "Standing Ovation", anim: 'handstand', points: 6700, time: 2.17 },
    ],
  },
  {
    id: 'olaf',
    name: 'Olaf Brennheim',
    nick: 'The Ox',
    from: 'Innsbruck, Austria',
    discipline: 'ski',
    stats: { speed: 7, edge: 2, air: 3, tricks: 3, stability: 10, boost: 7 },
    skin: 0xf0c1a0,
    hair: 0xb5651d,
    build: 1.15,
    bio: 'Big-mountain legend with a beard you could lose a snowball in. Turns like a cargo ship; nothing knocks him over.',
    shout: 'Ja! Wunderbar!',
    unlock: 0,
    outfits: [
      o('Alpine', 0x2e7d32, 0xc62828, 0xffffff, 'beanie', 0xc62828, { kind: 'free' }),
      o('Lederhosen', 0x6d4c41, 0x3e2723, 0x9ccc65, 'cap', 0x2e7d32, { kind: 'golds', n: 2 }),
      o('Yeti Hunter', 0xeeeeee, 0x5d6d7e, 0x1e88e5, 'helmet', 0xeeeeee, { kind: 'book', pct: 40 }),
      o('Golden Ox', 0xe6b422, 0x4e342e, 0xffffff, 'beanie', 0xe6b422, { kind: 'allGold' }),
    ],
    ubers: [
      { name: "Avalanche", anim: 'cannonball', points: 3200, time: 1.35 },
      { name: "Yodel Ay", anim: 'guitar', points: 3500, time: 1.4 },
      { name: "Bratwurst Barrel", anim: 'boardSpin', points: 3900, time: 1.48 },
      { name: "Beard Bomb", anim: 'superman', points: 3300, time: 1.33 },
      { name: "Mountain King", anim: 'surfer', points: 5700, time: 2.05 },
      { name: "Oompah Overdrive", anim: 'helicopter', points: 6300, time: 2.15 },
    ],
  },
  {
    id: 'skye',
    name: 'Skye Delacroix',
    nick: 'Firecracker',
    from: 'Marseille, France',
    discipline: 'ski',
    stats: { speed: 5, edge: 3, air: 9, tricks: 8, stability: 2, boost: 9 },
    skin: 0xf5d0b5,
    hair: 0xff5a1f,
    build: 0.94,
    bio: 'All gas, no brakes, no fear, no plan. Biggest air on two planks, and the most spectacular wipeouts.',
    shout: 'Allez, BOOM!',
    unlock: 5,
    outfits: [
      o('Firecracker', 0xff2d55, 0x1c1c1c, 0xffd60a, 'helmet', 0xffd60a, { kind: 'free' }),
      o('Riviera', 0x3a86ff, 0xffffff, 0xff006e, 'cap', 0xffffff, { kind: 'golds', n: 2 }),
      o('Punk', 0x111111, 0x7a0026, 0x39ff14, 'mohawk', 0x39ff14, { kind: 'book', pct: 40 }),
      o('Supernova', 0xffbe0b, 0xff006e, 0xffffff, 'mohawk', 0xffbe0b, { kind: 'allGold' }),
    ],
    ubers: [
      { name: "Bottle Rocket", anim: 'helicopter', points: 3400, time: 1.3 },
      { name: "Catherine Wheel", anim: 'boardSpin', points: 3800, time: 1.4 },
      { name: "Grand Finale", anim: 'tornado', points: 4300, time: 1.5 },
      { name: "Sparkler", anim: 'guitar', points: 3600, time: 1.35 },
      { name: "Big Bang", anim: 'splits', points: 6300, time: 2.1 },
      { name: "Supernova", anim: 'moonwalk', points: 7000, time: 2.2 },
    ],
  },
  {
    id: 'tavi',
    name: 'Tavi Kahale',
    nick: 'Tsunami',
    from: 'Hilo, Hawaiʻi',
    discipline: 'ski',
    stats: { speed: 5, edge: 9, air: 4, tricks: 4, stability: 6, boost: 10 },
    skin: 0x9c6644,
    hair: 0x1a1110,
    build: 1.05,
    bio: 'Big-wave surfer who skis the mountain like a swell: carving, pumping, riding a boost wave forever.',
    shout: 'Shoots, brah!',
    unlock: 12,
    outfits: [
      o('Hibiscus', 0xff5d73, 0x0081a7, 0xfed9b7, 'buzz', 0x1a1110, { kind: 'free' }),
      o('Reef', 0x00afb9, 0xf07167, 0xffffff, 'cap', 0xf07167, { kind: 'golds', n: 2 }),
      o('Lava Flow', 0x3d0c02, 0x141414, 0xff5400, 'helmet', 0xff5400, { kind: 'book', pct: 40 }),
      o('Big Kahuna', 0xffd166, 0x06d6a0, 0xffffff, 'buzz', 0x1a1110, { kind: 'allGold' }),
    ],
    ubers: [
      { name: "Barrel Roll", anim: 'cannonball', points: 3200, time: 1.33 },
      { name: "Hang Ten", anim: 'surfer', points: 3600, time: 1.4 },
      { name: "Riptide", anim: 'tornado', points: 4000, time: 1.48 },
      { name: "Shaka", anim: 'guitar', points: 3400, time: 1.35 },
      { name: "Big Kahuna", anim: 'superman', points: 5800, time: 2.05 },
      { name: "Tsunami", anim: 'moonwalk', points: 6500, time: 2.15 },
    ],
  },
];

/**
 * Everyone's seventh Uber, on X + L2 + R2: the really crazy one. Snowboarders do the Cosmic Meltdown and skiers the
 * Polar Vortex: tumbling on every axis at once, the gear whirling round in a figure of eight, arms windmilling, legs
 * scissoring. The longest and biggest-scoring Uber there is.
 */
for (const r of RIDERS)
  r.ubers.push(r.discipline === 'board' ? { name: 'Cosmic Meltdown', anim: 'mayhem', points: 12000, time: 2.5 } : { name: 'Polar Vortex', anim: 'mayhem', points: 12000, time: 2.5 });

export const riderById = (id: string): Rider => RIDERS.find((r) => r.id === id) ?? RIDERS[0];
