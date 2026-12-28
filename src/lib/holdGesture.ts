// The press-and-hold on the round assistant button (brief ai-assistant-voice-dictation, ADR 181), as a pure state machine so a node test can check it. The button feeds it pointer events and one
// timer tick; it answers with what to do. A tap (down and up before the hold time) is not an effect: the button's own click opens the chat as it always did, so keyboard and screen-reader
// presses (a click with no pointer events) keep working. A hold, or a finger that slides, makes the click that follows be ignored.

/** How long a finger stays down before it is a hold. */
export const HOLD_MS = 500;
/** How far the finger may move before the hold time is up; past it the press is a scroll, not a hold. */
export const MOVE_PX = 10;
/** A timer set for HOLD_MS can fire a few milliseconds early against `performance.now()`; that still counts as the hold. */
export const HOLD_SLACK_MS = 5;

export type HoldPhase = 'idle' | 'pressed' | 'holding' | 'moved';
export interface HoldState { phase: HoldPhase; x: number; y: number; at: number; id: number | null }
export type HoldEvent =
  | { type: 'down'; x: number; y: number; at: number; id: number }
  | { type: 'move'; x: number; y: number; id: number }
  | { type: 'tick'; at: number }
  | { type: 'up'; id: number }
  | { type: 'cancel'; id: number };
/** `hold`: open the chat and start listening. `release`: the finger came up (or was taken away) after a hold, so stop listening. `ignore-click`: the press was a hold or a slide, so the click that may follow is not a tap. */
export type HoldEffect = 'none' | 'hold' | 'release' | 'ignore-click';

export const IDLE: HoldState = { phase: 'idle', x: 0, y: 0, at: 0, id: null };

export function stepHold(s: HoldState, e: HoldEvent): { state: HoldState; effect: HoldEffect } {
  switch (e.type) {
    case 'down':
      // A second finger, or a press while one is already tracked, is ignored: one session listens.
      if (s.phase !== 'idle') return { state: s, effect: 'none' };
      return { state: { phase: 'pressed', x: e.x, y: e.y, at: e.at, id: e.id }, effect: 'none' };
    case 'move': {
      if (s.phase !== 'pressed' || e.id !== s.id) return { state: s, effect: 'none' };
      if (Math.hypot(e.x - s.x, e.y - s.y) > MOVE_PX) return { state: { ...s, phase: 'moved' }, effect: 'ignore-click' };
      return { state: s, effect: 'none' };
    }
    case 'tick':
      if (s.phase === 'pressed' && e.at - s.at >= HOLD_MS - HOLD_SLACK_MS) return { state: { ...s, phase: 'holding' }, effect: 'hold' };
      return { state: s, effect: 'none' };
    case 'up':
    case 'cancel':
      if (e.id !== s.id) return { state: s, effect: 'none' };
      if (s.phase === 'holding') return { state: IDLE, effect: 'release' };
      return { state: IDLE, effect: 'none' };
  }
}
