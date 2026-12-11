// The Store: looks bought with coins from results. Five categories, each running from mild to wild, priced from 100
// coins up to 7,500 (about fifteen wins). Rides, headwear, clothes and accessories are worn per rider; power looks
// change how your items look for everyone. Pure looks: none of them change a stat. Every design is original.
import type { Discipline } from './riders';

export type CosCat = 'ride' | 'head' | 'clothes' | 'acc' | 'power' | 'uber';
export type PowerSlot = 'snowball' | 'rampage' | 'avalanche' | 'comet' | 'penguins' | 'mine' | 'shield' | 'boost' | 'uber1' | 'uber2' | 'uber3';

export interface Cosmetic {
  id: string;
  cat: CosCat;
  name: string;
  price: number;
  blurb: string;
  /** rides are for one discipline */
  discipline?: Discipline;
  /** power looks replace one item's look */
  slot?: PowerSlot;
}

export const CAT_NAMES: Record<CosCat, string> = { ride: 'Boards & Skis', head: 'Hats & Helmets', clothes: 'Clothes', acc: 'Accessories', power: 'Power Looks', uber: 'Uber Looks' };
/** power looks and Uber looks are worn by the player (one per slot, every rider), not per rider */
export const isSlotted = (c: Cosmetic): boolean => c.cat === 'power' || c.cat === 'uber';
export const SLOT_NAMES: Record<PowerSlot, string> = { snowball: 'Snowballs', rampage: 'Yeti Rampage', avalanche: 'Avalanche', comet: 'Frost Comet', penguins: 'Penguin Parade', mine: 'Ice Patch', shield: 'Bubble', boost: 'Boost trail', uber1: 'Quick Ubers (L1 R1 L2 R2)', uber2: 'Long Ubers (L1+L2, R1+R2)', uber3: 'The crazy Uber (L2+R2)' };
/** which Uber look slot an Uber (by its slot 0-6) uses: the four quick ones, the two long ones, the crazy one */
export const uberLookSlot = (slot: number): PowerSlot => (slot < 4 ? 'uber1' : slot < 6 ? 'uber2' : 'uber3');

/** prices climb from 100 to 7,500 along a list (mild first, wild last), rounded to 50 */
function ladder(i: number, n: number): number {
  return Math.round((100 * Math.pow(75, i / Math.max(1, n - 1))) / 50) * 50;
}
type Row = [string, string, string];
function cat(c: CosCat, rows: Row[], extra?: (i: number) => Partial<Cosmetic>): Cosmetic[] {
  return rows.map(([id, name, blurb], i) => ({ id, cat: c, name, blurb, price: ladder(i, rows.length), ...(extra?.(i) ?? {}) }));
}

const BOARDS: Row[] = [
  ['rb-stripe', 'Racing Stripe', 'Clean lines, fast vibes.'],
  ['rb-checker', 'Checkerboard', 'For riders who never stop moving.'],
  ['rb-wood', 'Wood Plank', 'Hand-carved. Probably.'],
  ['rb-camo', 'Arctic Camo', 'You cannot see this board.'],
  ['rb-neon', 'Neon Glow', 'Lights up the night runs.'],
  ['rb-surf', 'Surfboard', 'Wrong season. Right attitude.'],
  ['rb-pizza', 'Pizza Slice', 'Extra cheese, extra speed.'],
  ['rb-tray', 'Cafeteria Tray', 'Lunch is over. Send it.'],
  ['rb-iron', 'Ironing Board', 'Press your luck.'],
  ['rb-door', 'Front Door', 'Knock knock. It is speed.'],
  ['rb-bacon', 'Giant Bacon', 'Sizzles on every landing.'],
  ['rb-gold', 'Solid Gold Bar', 'Heavy. Shiny. Ridiculous.'],
];
const SKIS: Row[] = [
  ['rs-stripe', 'Racing Stripes', 'A classic pair.'],
  ['rs-wood', 'Retro Wooden', 'From your grandad’s attic.'],
  ['rs-neon', 'Neon Glow', 'Glow-in-the-dark planks.'],
  ['rs-water', 'Water Skis', 'Very confused about the weather.'],
  ['rs-ruler', 'Rulers', 'Measure every metre of air.'],
  ['rs-pencil', 'Pencils', 'Sharpened for speed.'],
  ['rs-hockey', 'Hockey Sticks', 'Slapshot down the mountain.'],
  ['rs-candy', 'Candy Canes', 'Minty fresh carving.'],
  ['rs-carrot', 'Carrots', 'Borrowed from a snowman.'],
  ['rs-baguette', 'Baguettes', 'Crusty on the outside.'],
  ['rs-fries', 'French Fries', 'Two very long fries. Salted.'],
  ['rs-gold', 'Golden Skis', 'Pure bling, both feet.'],
];
const HEAD: Row[] = [
  ['h-bobble', 'Bobble Beanie', 'A fat pom-pom on top.'],
  ['h-trucker', 'Trucker Cap', 'Mesh back, big brim.'],
  ['h-back', 'Backwards Cap', 'Effortlessly cool.'],
  ['h-earmuff', 'Earmuffs', 'Fluffy and warm.'],
  ['h-band', 'Headband (no helmet)', 'Hair out, wind in it.'],
  ['h-bucket', 'Bucket Hat', 'Rain or shine or snow.'],
  ['h-cowboy', 'Cowboy Hat', 'Yeehaw down the hill.'],
  ['h-top', 'Top Hat', 'Very fancy. Very tall.'],
  ['h-viking', 'Horned Helmet', 'Raid the podium.'],
  ['h-cat', 'Cat Ear Helmet', 'Purr-fect landings.'],
  ['h-bunny', 'Bunny Ears', 'Hop to it.'],
  ['h-chef', 'Chef Hat', 'Cooking up tricks.'],
  ['h-pirate', 'Pirate Hat', 'Arr, fresh powder.'],
  ['h-party', 'Party Hat', 'Every run is a party.'],
  ['h-propeller', 'Propeller Cap', 'Spins when you spin.'],
  ['h-mohawk', 'Mohawk Helmet', 'A spiky ridge of punk.'],
  ['h-cone', 'Traffic Cone', 'Caution: incoming.'],
  ['h-wizard', 'Wizard Hat', 'Starry and pointy.'],
  ['h-crown', 'Crown', 'Royalty of the mountain.'],
  ['h-shark', 'Shark Head', 'Chomp.'],
  ['h-fishbowl', 'Fishbowl Helmet', 'Comes with a fish.'],
  ['h-unicorn', 'Unicorn Helmet', 'One glittering horn.'],
  ['h-disco', 'Disco Ball Helmet', 'Mirrors on mirrors.'],
  ['h-halo', 'Golden Halo', 'An angel on a snowboard.'],
];
const CLOTHES: Row[] = [
  ['c-navy', 'Classic Ski Suit', 'Navy and sensible.'],
  ['c-track', 'Tracksuit', 'Three stripes of attitude.'],
  ['c-flannel', 'Lumberjack Flannel', 'Plaid and proud.'],
  ['c-80s', 'Retro 80s Neon', 'Loud colours, louder riding.'],
  ['c-tank', 'Jeans & Tank Top', 'Who needs a jacket?'],
  ['c-hawaii', 'Hawaiian Shirt', 'Flowers and shorts in the snow.'],
  ['c-pajamas', 'Pajamas', 'Rolled straight out of bed.'],
  ['c-tux', 'Tuxedo', 'Black tie, black diamond.'],
  ['c-70s', '70s Onesie', 'Flares, stripes and groove.'],
  ['c-ref', 'Referee Stripes', 'Calls every foul.'],
  ['c-zebra', 'Zebra Print', 'Striped all over.'],
  ['c-swim', 'Swimsuit', 'Brave. Very brave.'],
  ['c-chef', 'Chef Whites', 'Double-breasted and spotless.'],
  ['c-astro', 'Astronaut Suit', 'One small step, one big air.'],
  ['c-knight', 'Knight Armour', 'Clanks on every landing.'],
  ['c-skeleton', 'Skeleton Suit', 'Bad to the bone.'],
  ['c-banana', 'Banana Suit', 'Peel out.'],
  ['c-hotdog', 'Hot Dog Suit', 'With mustard.'],
  ['c-rocknroll', 'Rock ’n’ Roll Jumpsuit', 'White, flared, rhinestoned, huge collar.'],
  ['c-dino', 'Dinosaur Onesie', 'Rawr, but cosy.'],
  ['c-gold', 'Solid Gold Suit', 'Shines from the top of the mountain.'],
  ['c-chicken', 'Blow-up Chicken', 'An inflatable chicken. Riding.'],
];
const ACC: Row[] = [
  ['a-scarf', 'Striped Scarf', 'Flaps in the wind.'],
  ['a-bowtie', 'Bow Tie', 'Dapper.'],
  ['a-fanny', 'Fanny Pack', 'Snacks for the lift.'],
  ['a-chain', 'Gold Chain', 'A little bling.'],
  ['a-pack', 'Big Backpack', 'Packed for an expedition.'],
  ['a-sunnies', 'Huge Sunglasses', 'Over the goggles.'],
  ['a-clock', 'Big Clock Necklace', 'Always know what time it is.'],
  ['a-cape', 'Cape', 'Heroic flapping included.'],
  ['a-tutu', 'Tutu', 'Pirouettes guaranteed.'],
  ['a-gopro', 'Camera Pole Pack', 'Films your every move from above.'],
  ['a-boombox', 'Shoulder Boombox', 'Bring your own soundtrack.'],
  ['a-balloon', 'Balloon', 'Tied to your back, bobbing along.'],
  ['a-parrot', 'Shoulder Parrot', 'Squawks at every trick.'],
  ['a-flag', 'Flag Pole', 'Plant it at the finish.'],
  ['a-float', 'Pool Float Ring', 'Wrong kind of water.'],
  ['a-tail', 'Dino Tail', 'Swishes behind you.'],
  ['a-angel', 'Angel Wings', 'Feathery and white.'],
  ['a-bat', 'Bat Wings', 'Leathery and dramatic.'],
  ['a-butterfly', 'Butterfly Wings', 'Fluttering colours.'],
  ['a-snorkel', 'Snorkel & Flippers', 'Ready for the deep powder.'],
  ['a-jetpack', 'Jetpack', 'Flames out the back. For show.'],
  ['a-trophy', 'Giant Trophy', 'Carried everywhere. Earned.'],
];
const POWERS: [string, string, string, PowerSlot][] = [
  ['p-rainbow', 'Rainbow Trail', 'Boost leaves a rainbow.', 'boost'],
  ['p-ducks', 'Rubber Ducks', 'Snowballs become squeaky ducks.', 'snowball'],
  ['p-oil', 'Oil Slick', 'Ice patches become oil slicks.', 'mine'],
  ['p-jelly', 'Jelly Puddle', 'Ice patches become wobbly jelly.', 'mine'],
  ['p-pies', 'Cream Pies', 'Snowballs become cream pies.', 'snowball'],
  ['p-melons', 'Watermelons', 'Snowballs become watermelons.', 'snowball'],
  ['p-bowling', 'Bowling Balls', 'Snowballs become bowling balls.', 'snowball'],
  ['p-firetrail', 'Fire Trail', 'Boost leaves flames.', 'boost'],
  ['p-confetti', 'Confetti Trail', 'Boost throws a party.', 'boost'],
  ['p-goldbubble', 'Golden Bubble', 'Your bubble shield turns gold.', 'shield'],
  ['p-hexfield', 'Hex Force Field', 'Your bubble becomes a hex shield.', 'shield'],
  ['p-ducklings', 'Duckling Parade', 'Penguins become ducklings.', 'penguins'],
  ['p-snowmen', 'Snowman Parade', 'Penguins become tiny snowmen.', 'penguins'],
  ['p-chickens', 'Rubber Chickens', 'Penguins become rubber chickens.', 'penguins'],
  ['p-donut', 'Giant Donut', 'Avalanches become a rolling donut.', 'avalanche'],
  ['p-cheese', 'Cheese Wheel', 'Avalanches become a cheese wheel.', 'avalanche'],
  ['p-discoball', 'Disco Ball', 'Avalanches become a giant disco ball.', 'avalanche'],
  ['p-fireballs', 'Fireballs', 'Snowballs become fireballs.', 'snowball'],
  ['p-meteor', 'Flaming Meteor', 'The comet becomes a flaming meteor.', 'comet'],
  ['p-pizza', 'Pizza Comet', 'The comet becomes a giant pizza.', 'comet'],
  ['p-discocomet', 'Disco Comet', 'The comet becomes a disco ball.', 'comet'],
  ['p-penguin', 'Giant Penguin', 'Your rampage is a giant penguin.', 'rampage'],
  ['p-snowman', 'Giant Snowman', 'Your rampage is a giant snowman.', 'rampage'],
  ['p-chicken', 'Giant Chicken', 'Your rampage is a giant chicken.', 'rampage'],
  ['p-robot', 'Mega Robot', 'Your rampage is a giant robot.', 'rampage'],
  ['p-trex', 'Giant T-Rex', 'Your rampage is a giant T-Rex.', 'rampage'],
];

/** Uber looks: how your Uber tricks look while you do them (a trail, a glow, a burst), for everyone to see */
const UBER_LOOKS: [string, string, string, PowerSlot][] = [
  ['p-ub-bubbles', 'Bubble Stream', 'Quick Ubers float a stream of bubbles up off you.', 'uber1'],
  ['p-ub-frost', 'Frostbite', 'Quick Ubers trail ice crystals and snowflakes.', 'uber1'],
  ['p-ub-comet', 'Comet Tail', 'Quick Ubers set you ablaze, flames streaming behind.', 'uber1'],
  ['p-ub-zap', 'Thunderbolt', 'Quick Ubers crackle with lightning.', 'uber1'],
  ['p-ub-ghost', 'Ghost Mist', 'Long Ubers leave an eerie green mist hanging in the air.', 'uber2'],
  ['p-ub-hearts', 'Heartbreaker', 'Long Ubers spiral pink and red up round you.', 'uber2'],
  ['p-ub-orbit', 'Neon Orbit', 'Long Ubers spin two neon streaks round you.', 'uber2'],
  ['p-ub-galaxy', 'Galaxy Swirl', 'Long Ubers turn a whole galaxy of stars round your waist.', 'uber2'],
  ['p-ub-tornado', 'Rainbow Tornado', 'The crazy Uber whips up a rainbow twister round you.', 'uber3'],
  ['p-ub-fireworks', 'Fireworks', 'The crazy Uber sets off fireworks all round you.', 'uber3'],
  ['p-ub-blackhole', 'Black Hole', 'The crazy Uber pulls everything in round you into the dark.', 'uber3'],
  ['p-ub-nova', 'Supernova', 'The crazy Uber goes off like an exploding star.', 'uber3'],
];

export const COSMETICS: Cosmetic[] = [
  ...cat('ride', BOARDS, () => ({ discipline: 'board' as Discipline })),
  ...cat('ride', SKIS, () => ({ discipline: 'ski' as Discipline })),
  ...cat('head', HEAD),
  ...cat('clothes', CLOTHES),
  ...cat('acc', ACC),
  ...POWERS.map(([id, name, blurb, slot], i) => ({ id, cat: 'power' as CosCat, name, blurb, slot, price: ladder(i, POWERS.length) })),
  ...UBER_LOOKS.map(([id, name, blurb, slot], i) => ({ id, cat: 'uber' as CosCat, name, blurb, slot, price: ladder(i, UBER_LOOKS.length) })),
];
export const cosmeticById = (id: string | undefined): Cosmetic | undefined => (id ? COSMETICS.find((c) => c.id === id) : undefined);

/** what a rider is wearing, and which power looks a player uses */
export interface Looks {
  ride?: string;
  head?: string;
  clothes?: string;
  acc?: string;
  powers?: Partial<Record<PowerSlot, string>>;
}

/** coins for a result: a race pays by place, a showoff by medal */
export function coinsFor(event: 'race' | 'showoff' | 'carnage', place: number, medal: number): number {
  if (event !== 'showoff') return place === 1 ? 500 : place === 2 ? 250 : place === 3 ? 100 : 0;
  return medal === 3 ? 500 : medal === 2 ? 250 : medal === 1 ? 100 : 0;
}
