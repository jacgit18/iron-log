import type { LogEntry } from '../types.ts';

// The progression step name an entry shows in the exercise history table (ADR 158 stores it on the entry; this is only how it reads).
// Names are text, trimmed; an empty or blank name is no step. Old entries, back-dated hand-logged sessions and exercises without steps have none.
export const stepNameOf = (e: Pick<LogEntry, 'stepName'>): string => (typeof e.stepName === 'string' ? e.stepName.trim() : '');

// The Step column exists only when some entry of the exercise has a step, so an exercise without steps keeps today's table exactly.
export const showStepColumn = (entries: readonly Pick<LogEntry, 'stepName'>[]): boolean => entries.some(e => stepNameOf(e) !== '');
