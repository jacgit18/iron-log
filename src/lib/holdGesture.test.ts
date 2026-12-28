import { describe, expect, it } from 'vitest';
import { HOLD_MS, HOLD_SLACK_MS, IDLE, MOVE_PX, stepHold, type HoldEvent, type HoldState } from './holdGesture.js';

const run = (events: HoldEvent[], from: HoldState = IDLE) => {
  let state = from; const effects: string[] = [];
  for (const e of events) { const r = stepHold(state, e); state = r.state; effects.push(r.effect); }
  return { state, effects };
};
const down = (at = 0, x = 100, y = 100, id = 1): HoldEvent => ({ type: 'down', x, y, at, id });

describe('stepHold', () => {
  it('a tap (up before the hold time) does nothing: the click opens the chat', () => {
    const r = run([down(0), { type: 'tick', at: HOLD_MS - 50 }, { type: 'up', id: 1 }]);
    expect(r.effects).toEqual(['none', 'none', 'none']);
    expect(r.state).toEqual(IDLE);
  });
  it('a hold of 500 ms starts listening once, and the release stops it', () => {
    const r = run([down(0), { type: 'tick', at: HOLD_MS }, { type: 'tick', at: HOLD_MS + 100 }, { type: 'up', id: 1 }]);
    expect(r.effects).toEqual(['none', 'hold', 'none', 'release']);
    expect(r.state).toEqual(IDLE);
  });
  it('a finger that moves more than 10 px first is a scroll: no hold, the click is ignored', () => {
    const r = run([down(0), { type: 'move', x: 100 + MOVE_PX + 1, y: 100, id: 1 }, { type: 'tick', at: 900 }, { type: 'up', id: 1 }]);
    expect(r.effects).toEqual(['none', 'ignore-click', 'none', 'none']);
    expect(r.state).toEqual(IDLE);
  });
  it('movement of exactly 10 px or less still counts as a steady finger', () => {
    const r = run([down(0), { type: 'move', x: 100 + MOVE_PX, y: 100, id: 1 }, { type: 'tick', at: HOLD_MS }]);
    expect(r.effects).toEqual(['none', 'none', 'hold']);
  });
  it('once held, moving the finger does not end the hold', () => {
    const r = run([down(0), { type: 'tick', at: HOLD_MS }, { type: 'move', x: 400, y: 400, id: 1 }, { type: 'up', id: 1 }]);
    expect(r.effects).toEqual(['none', 'hold', 'none', 'release']);
  });
  it('a cancelled pointer after a hold releases; before a hold it does nothing', () => {
    expect(run([down(0), { type: 'tick', at: HOLD_MS }, { type: 'cancel', id: 1 }]).effects).toEqual(['none', 'hold', 'release']);
    expect(run([down(0), { type: 'cancel', id: 1 }]).effects).toEqual(['none', 'none']);
  });
  it('a second finger is ignored: one session listens', () => {
    const r = run([down(0), down(10, 5, 5, 2), { type: 'tick', at: HOLD_MS }, { type: 'up', id: 2 }, { type: 'up', id: 1 }]);
    expect(r.effects).toEqual(['none', 'none', 'hold', 'none', 'release']);
  });
  it('a timer that fires a few ms early still makes the hold, but not a long way early', () => {
    expect(run([down(0), { type: 'tick', at: HOLD_MS - HOLD_SLACK_MS }, { type: 'up', id: 1 }]).effects).toEqual(['none', 'hold', 'release']);
    expect(run([down(0), { type: 'tick', at: HOLD_MS - HOLD_SLACK_MS - 1 }, { type: 'up', id: 1 }]).effects).toEqual(['none', 'none', 'none']);
  });
  it('a slow slide (longer than the hold time) never becomes a hold, whenever the finger lifts', () => {
    const r = run([down(0), { type: 'move', x: 130, y: 100, id: 1 }, { type: 'tick', at: 700 }, { type: 'tick', at: 2000 }, { type: 'up', id: 1 }]);
    expect(r.effects).toEqual(['none', 'ignore-click', 'none', 'none', 'none']);
    expect(r.state).toEqual(IDLE);
  });
  it('a tick with no press is nothing', () => {
    expect(run([{ type: 'tick', at: 9999 }]).effects).toEqual(['none']);
  });
});
