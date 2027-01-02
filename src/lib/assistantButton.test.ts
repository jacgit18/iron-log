import { describe, expect, it } from 'vitest';
import { assistantOffered, BUTTON_PX, liftAboveTimerBar, PILL_SHIFT_PX, showAssistantButton } from './assistantButton.js';

describe('showAssistantButton', () => {
  const base = { on: true, tab: 'board', sheetOpen: false };
  it('is drawn for a signed-in account on every tab but Settings', () => {
    for (const tab of ['board', 'daily', 'progress', 'program', 'plans']) expect(showAssistantButton({ ...base, tab })).toBe(true);
    expect(showAssistantButton({ ...base, tab: 'settings' })).toBe(false);
  });
  it('is not drawn without an account or while a sheet is open', () => {
    expect(showAssistantButton({ ...base, on: false })).toBe(false);
    expect(showAssistantButton({ ...base, sheetOpen: true })).toBe(false);
  });
});

describe('assistantOffered', () => {
  const ok = { known: true, expired: false, suspended: false };
  it('is offered to a signed-in session', () => { expect(assistantOffered(ok)).toBe(true); });
  it('is not offered when signed out, expired or suspended', () => {
    expect(assistantOffered({ ...ok, known: false })).toBe(false);
    expect(assistantOffered({ ...ok, expired: true })).toBe(false);
    expect(assistantOffered({ ...ok, suspended: true })).toBe(false);
  });
});

describe('liftAboveTimerBar', () => {
  it('is the measured bar height, rounded up, and 0 with no bar', () => {
    expect(liftAboveTimerBar(0)).toBe(0);
    expect(liftAboveTimerBar(96)).toBe(96);
    expect(liftAboveTimerBar(96.2)).toBe(97);
  });
  it('treats a bad reading as no bar', () => {
    expect(liftAboveTimerBar(-5)).toBe(0);
    expect(liftAboveTimerBar(Number.NaN)).toBe(0);
  });
  it('the pill shift is the button plus an 8px gap', () => {
    expect(PILL_SHIFT_PX).toBe(BUTTON_PX + 8);
  });
});
