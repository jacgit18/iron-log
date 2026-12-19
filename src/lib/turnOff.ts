import type { ProgramSlot } from '../types.ts';

// A program card can be switched off: it stays in the program (and its history) but leaves the Board and the Board's
// counts. Absent `off` means on. Board-facing callers use `onBoard`; history callers keep every card.
export const isOff = (s: { off?: true }): boolean => s.off === true;
export const onBoard = <T extends { off?: true }>(slots: T[]): T[] => slots.filter(s => !isOff(s));
// Flips the switch on a card: the key is deleted when the card is turned on, as `bw` and `from` are.
export function toggleOff(s: ProgramSlot): void { if (s.off) delete s.off; else s.off = true; }
// Cards still on, for a day of the program editor (the day's "x exercises" counts).
export const onCount = (slots: { off?: true }[]): number => onBoard(slots).length;
