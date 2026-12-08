// Renaming riders: your name for them is used everywhere; blank (Reset) goes back to their own.
import { describe, expect, it } from 'vitest';
import { RIDERS } from '../src/data/riders';
import { NAME_MAX, renameRider, riderName } from '../src/save';

describe('rider names', () => {
  const id = RIDERS[0].id;
  it('a new name sticks, tidied up and kept short', () => {
    renameRider(id, '   Turbo    Waffle  ');
    expect(riderName(id)).toBe('Turbo Waffle');
    renameRider(id, 'x'.repeat(40) + '<b>');
    expect(riderName(id).length).toBe(NAME_MAX);
    expect(riderName(id)).not.toContain('<');
  });
  it('blank goes back to their own name', () => {
    renameRider(id, 'Somebody');
    renameRider(id, '');
    expect(riderName(id)).toBe(RIDERS[0].name);
  });
  it('other riders keep theirs', () => {
    renameRider(id, 'Mine');
    expect(riderName(RIDERS[1].id)).toBe(RIDERS[1].name);
    renameRider(id, '');
  });
});
