// Smooth noise for terrain and textures (looks only: the course you ride is a formula in game/track.ts). Gradient
// noise in 2D, layered into fractal noise, and a "ridged" kind for mountain crests.

const PERM = new Uint8Array(512);
{
  // a fixed shuffle, so every world looks the same on every machine
  const p = Array.from({ length: 256 }, (_, i) => i);
  let s = 1234567;
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}
const GX = [1, -1, 1, -1, 1, -1, 0, 0];
const GY = [1, 1, -1, -1, 0, 0, 1, -1];
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** gradient noise, about -1..1 */
export function noise2(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const X = xi & 255;
  const Y = yi & 255;
  const g = (h: number, dx: number, dy: number) => {
    const k = h & 7;
    return GX[k] * dx + GY[k] * dy;
  };
  const aa = g(PERM[X + PERM[Y]], xf, yf);
  const ba = g(PERM[X + 1 + PERM[Y]], xf - 1, yf);
  const ab = g(PERM[X + PERM[Y + 1]], xf, yf - 1);
  const bb = g(PERM[X + 1 + PERM[Y + 1]], xf - 1, yf - 1);
  const u = fade(xf);
  const v = fade(yf);
  return (aa + (ba - aa) * u + (ab - aa + (bb - ba - ab + aa) * u) * v) * 1.4;
}

/** fractal noise: octaves of detail, each half the size and half the height of the last (about -1..1) */
export function fbm(x: number, y: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += noise2(x, y) * amp;
    norm += amp;
    x = x * 2.03 + 17.1;
    y = y * 2.03 - 9.7;
    amp *= 0.5;
  }
  return sum / norm;
}

/** ridged noise: sharp crests and valleys, for mountains (0..1) */
export function ridged(x: number, y: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let w = 1;
  for (let o = 0; o < octaves; o++) {
    let n = 1 - Math.abs(noise2(x, y));
    n *= n;
    // each finer layer shows mostly where the coarser one is already high (crests get craggier than valleys)
    sum += n * amp * w;
    w = Math.min(1, n * 1.6);
    norm += amp;
    x = x * 2.1 + 5.3;
    y = y * 2.1 - 3.1;
    amp *= 0.5;
  }
  return sum / norm;
}
