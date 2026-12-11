// Uber looks: power looks that change how Uber tricks look. The four quick Ubers (L1 R1 L2 R2) share one slot, the two
// long ones (L1+L2, R1+R2) another, and the crazy one (L2+R2) its own.
import { describe, expect, it } from 'vitest';
import { COSMETICS, uberLookSlot } from '../src/data/cosmetics';
import { UBER_BITS } from '../src/data/riders';

describe('Uber looks', () => {
  it('each Uber uses the slot for its length', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(uberLookSlot)).toEqual(['uber1', 'uber1', 'uber1', 'uber1', 'uber2', 'uber2', 'uber3']);
    // (slots 4 and 5 are the pairs L1+L2 and R1+R2; 6 is L2+R2)
    expect(UBER_BITS.slice(4)).toEqual([5, 10, 12]);
  });
  it('the Store has looks for every slot, in their own Uber Looks tab, with prices', () => {
    for (const s of ['uber1', 'uber2', 'uber3']) {
      const items = COSMETICS.filter((c) => c.slot === s);
      expect(items.length).toBeGreaterThan(0);
      for (const c of items) {
        expect(c.cat).toBe('uber');
        expect(c.price).toBeGreaterThanOrEqual(100);
      }
    }
  });
});
