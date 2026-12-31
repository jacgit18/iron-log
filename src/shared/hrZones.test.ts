import { describe, expect, it } from 'vitest';
import { bandOf, cleanHrZones, inZone, maxHrInUse, zoneOf } from './hrZones.js';
import { normConfig, normConfigDoc } from './config.js';

describe('zoneOf', () => {
  it('has its boundaries at 50, 60, 70, 80, 90 and 100 percent of max', () => {
    const m = 200;
    expect([99, 100, 119, 120, 139, 140, 159, 160, 179, 180, 199, 200].map(b => zoneOf(b, m))).toEqual([null, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5]);
  });
  it('is Zone 5 above max, nothing under 50 percent, and nothing without a heart rate or a max', () => {
    expect(zoneOf(230, 190)).toBe(5);
    expect(zoneOf(60, 190)).toBeNull();
    expect(zoneOf(null, 190)).toBeNull();
    expect(zoneOf(120, null)).toBeNull();
    expect(zoneOf(120, 0)).toBeNull();
  });
});

describe('bandOf', () => {
  it('gives whole-bpm bands that line up with zoneOf and do not overlap', () => {
    for (const max of [150, 171, 188, 190, 200, 207]) {
      for (let z = 1; z <= 5; z++) {
        const b = bandOf(z, max)!;
        expect(zoneOf(b.lo, max)).toBe(z); expect(zoneOf(b.hi, max)).toBe(z);
        if (z < 5) expect(bandOf(z + 1, max)!.lo).toBe(b.hi + 1);
      }
    }
  });
  it('reads 114 to 132 for Zone 2 of 190, ends Zone 5 at max, and is null without a max or for a bad zone', () => {
    expect(bandOf(2, 190)).toEqual({ lo: 114, hi: 132 });
    expect(bandOf(5, 190)).toEqual({ lo: 171, hi: 190 });
    expect(bandOf(2, null)).toBeNull(); expect(bandOf(0, 190)).toBeNull(); expect(bandOf(6, 190)).toBeNull();
  });
});

describe('inZone', () => {
  it('is in, above or below the target zone', () => {
    expect(inZone(125, 2, 190)).toBe('in');
    expect(inZone(114, 2, 190)).toBe('in'); expect(inZone(132, 2, 190)).toBe('in');
    expect(inZone(133, 2, 190)).toBe('above');
    expect(inZone(113, 2, 190)).toBe('below');
    expect(inZone(60, 2, 190)).toBe('below');
    expect(inZone(190, 5, 190)).toBe('in'); expect(inZone(215, 5, 190)).toBe('in'); // Zone 5's top is inclusive
    expect(inZone(171, 4, 190)).toBe('above');
  });
  it('says nothing without a heart rate or a max', () => {
    expect(inZone(null, 2, 190)).toBeNull(); expect(inZone(125, 2, null)).toBeNull(); expect(inZone(125, 9, 190)).toBeNull();
  });
});

describe('maxHrInUse', () => {
  it('typed wins, else the highest logged, else none', () => {
    expect(maxHrInUse(190, 205)).toEqual({ max: 190, source: 'typed' });
    expect(maxHrInUse(undefined, 188)).toEqual({ max: 188, source: 'logged' });
    expect(maxHrInUse(undefined, null)).toEqual({ max: null, source: null });
    expect(maxHrInUse(undefined, 110)).toEqual({ max: null, source: null }); // a session peak of 110 is not a max
    expect(maxHrInUse(undefined, 240)).toEqual({ max: null, source: null });
    expect(maxHrInUse(99, 150)).toEqual({ max: 150, source: 'logged' }); // a typed value outside 100 to 230 is not used
  });
});

describe('cleanHrZones and the config', () => {
  it('keeps a whole maxHr from 100 to 230 and drops the rest', () => {
    expect(cleanHrZones({ maxHr: 190 })).toEqual({ maxHr: 190 });
    for (const bad of [99, 231, 190.5, '190', null, NaN]) expect(cleanHrZones({ maxHr: bad })).toBeUndefined();
    expect(cleanHrZones(null)).toBeUndefined(); expect(cleanHrZones([])).toBeUndefined();
  });
  it('keeps keys it does not know (ADR 122), safe and bounded, and never __proto__', () => {
    expect(cleanHrZones({ maxHr: 190, method: 'reserve', restHr: 52 })).toEqual({ maxHr: 190, method: 'reserve', restHr: 52 });
    expect(cleanHrZones({ maxHr: 5, method: 'reserve' })).toEqual({ method: 'reserve' });
    expect(Object.keys(cleanHrZones(JSON.parse('{"maxHr":190,"__proto__":{"x":1}}'))!)).toEqual(['maxHr']);
  });
  it('round-trips through normConfig and normConfigDoc, and a bad value deletes the key', () => {
    const c = { hrZones: { maxHr: 190, method: 'reserve' } };
    expect(normConfig(c).hrZones).toEqual(c.hrZones);
    expect(normConfigDoc(c)!.hrZones).toEqual(c.hrZones);
    expect('hrZones' in normConfig({ hrZones: { maxHr: 5 } })).toBe(false);
    expect('hrZones' in normConfigDoc({ hrZones: 'x' })!).toBe(false);
  });
});
