// Uber tricks from the Store: whole new Ubers, bought once, put on a button of their kind for any rider. The old
// Uber looks (flares on Ubers) are gone, and whoever bought one gets the coins back, once.
import { describe, expect, it } from 'vitest';
import { COSMETICS } from '../src/data/cosmetics';
import { cleanUberOrder, riderById, SHOP_UBERS, UBER_TIERS, withUberOrder } from '../src/data/riders';
import { bookFor } from '../src/data/tricks';
import { freshProfile, profile, retireUberLooks, setUberButton, takeOffUber, uberChoices, uberOrderFor } from '../src/save';

describe('Store Ubers', () => {
  it('every Store Uber is in the Uber Tricks tab, with a price, and new moves', () => {
    for (const u of SHOP_UBERS) {
      const c = COSMETICS.find((x) => x.id === u.id)!;
      expect(c.cat).toBe('uber');
      expect(c.price).toBeGreaterThan(0);
      expect(UBER_TIERS[u.tier]).toBeTruthy();
    }
    expect(COSMETICS.some((c) => c.id.startsWith('p-ub-'))).toBe(false);
    expect(new Set(SHOP_UBERS.map((u) => u.anim)).size).toBe(SHOP_UBERS.length);
    // six quick, four long, two crazy
    expect([0, 1, 2].map((k) => SHOP_UBERS.filter((u) => u.tier === k).length)).toEqual([6, 4, 2]);
  });
  it('a Store Uber only goes on a button of its kind', () => {
    const quick = SHOP_UBERS.find((u) => u.tier === 0)!.id;
    const long = SHOP_UBERS.find((u) => u.tier === 1)!.id;
    expect(cleanUberOrder([quick, 1, 2, 3, 4, 5, 6])).toEqual([quick, 1, 2, 3, 4, 5, 6]);
    expect(cleanUberOrder([0, 1, 2, 3, quick, 5, 6])).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(cleanUberOrder([long, 1, 2, 3, 4, 5, 6])).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it('the rider does it on that button, and the Trick Book lists it there', () => {
    const u = SHOP_UBERS.find((x) => x.tier === 1)!;
    const r = withUberOrder(riderById('roxy'), [0, 1, 2, 3, 4, u.id, 6]);
    expect(r.ubers[5].name).toBe(u.name);
    expect(r.ubers[5].anim).toBe(u.anim);
    expect(r.ubers[4].ix).toBe(4);
    expect(bookFor(r).some((e) => e.id === u.id)).toBe(true);
  });
  it('putting one on swaps or replaces; taking it off puts the rider\'s own back; unbought ones never stay on', () => {
    const u = SHOP_UBERS.find((x) => x.tier === 0)!;
    profile.uberOrder = {};
    profile.owned = [];
    expect(uberChoices(0)).toEqual([0, 1, 2, 3]);
    profile.owned = [u.id];
    expect(uberChoices(2)).toEqual([0, 1, 2, 3, u.id]);
    expect(uberChoices(4)).toEqual([4, 5]);
    setUberButton('roxy', 2, u.id);
    expect(uberOrderFor('roxy')).toEqual([0, 1, u.id, 3, 4, 5, 6]);
    setUberButton('roxy', 0, u.id);
    expect(uberOrderFor('roxy')).toEqual([u.id, 1, 0, 3, 4, 5, 6]);
    takeOffUber('roxy', u.id);
    expect(uberOrderFor('roxy')).toEqual([2, 1, 0, 3, 4, 5, 6]);
    setUberButton('roxy', 3, u.id);
    profile.owned = [];
    expect(uberOrderFor('roxy')).toEqual([2, 1, 0, 3, 4, 5, 6]);
  });
  it('old Uber looks are paid back once and taken away', () => {
    const p = { ...freshProfile(), coins: 10, owned: ['p-ub-nova', 'p-ub-bubbles', 'h-1'], powers: { uber1: 'p-ub-bubbles' } as never };
    retireUberLooks(p);
    expect(p.coins).toBe(10 + 7500 + 100);
    expect(p.owned).toEqual(['h-1']);
    expect((p.powers as Record<string, string>).uber1).toBeUndefined();
    p.owned.push('p-ub-nova');
    retireUberLooks(p);
    expect(p.coins).toBe(7610);
    expect(p.owned).toEqual(['h-1']);
  });
});
