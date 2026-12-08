// Every source file is clean UTF-8: no byte-order mark and no mangled characters (UTF-8 read back as Windows-1252,
// which turns an emoji like ☄️ into "â˜„ï¸" on screen).
import { expect, it } from 'vitest';

const sources = import.meta.glob(['../src/**/*.{ts,css,json}', '../index.html'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

it('source files are clean UTF-8', () => {
  const names = Object.keys(sources);
  expect(names.length).toBeGreaterThan(20);
  const bad: string[] = [];
  for (const [f, s] of Object.entries(sources)) {
    if (s.charCodeAt(0) === 0xfeff) bad.push(`${f}: byte-order mark`);
    // the tell-tale pairs: Ã or Â before a Latin-1 symbol, or â€ / ï¸ / ðŸ from a mangled punctuation mark or emoji
    if (/[ÃÂ][\u0080-ÿ]|â€|ï¸|ðŸ/.test(s)) bad.push(`${f}: mangled characters`);
  }
  expect(bad).toEqual([]);
});
