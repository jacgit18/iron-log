// Dictation into the assistant's question box (brief ai-assistant-voice-dictation, ADR 181), as pure functions and one timer helper so node tests can check them. The browser's recogniser is
// wrapped by `hooks/useDictation.ts` and nothing else touches it.

/** Listening ends by itself after this long. */
export const MAX_LISTEN_MS = 60_000;
/** Listening ends with a note when nothing has been heard for this long. */
export const SILENCE_MS = 8_000;
/** The microphone must open (after any permission prompt) within this long of starting, or listening ends with a note. */
export const START_GUARD_MS = 15_000;
/** How long the finger must have been down to be a hold is in `holdGesture.ts`. A short buzz when listening starts (Android only). */
export const BUZZ_MS = 15;

/** Why listening ended. Only some of them say something to the person. */
export type StopReason = 'release' | 'tap' | 'timeout' | 'closed' | 'screen' | 'typed' | 'hidden' | 'silence' | 'error' | 'ended';

export type DictationProblem = 'permission' | 'noStart' | 'nothing' | 'offline' | 'microphone' | 'unsupported' | 'disabled' | 'failed' | 'full';

export const DICTATION_MESSAGES: Record<DictationProblem, string> = {
  permission: 'The microphone is blocked. Allow it for this site in your browser’s settings, then try again.',
  noStart: 'Dictation didn’t start. Try again.',
  nothing: 'I didn’t hear anything. Try again, or type your question.',
  offline: 'Dictation needs a connection. You can still type.',
  microphone: 'Couldn’t use the microphone. Another app may be using it.',
  unsupported: 'This browser can’t turn speech into text. You can still type.',
  disabled: 'Dictation is off while the chat can’t take a question.',
  failed: 'Dictation stopped. Try again, or type your question.',
  full: 'The box is full, so the rest of what you said was left out.',
};

/** The recogniser's error code as a problem to tell the person, or null when the code is not a problem (we stopped it ourselves). */
export function problemOf(code: string): DictationProblem | null {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed': return 'permission';
    case 'no-speech': return 'nothing';
    case 'network': return 'offline';
    case 'audio-capture': return 'microphone';
    case 'aborted': return null;
    default: return 'failed'; // language-not-supported, bad-grammar, anything a browser adds later
  }
}

/** Whether the start guard should run, given the browser's microphone permission state (null when it cannot be read). While the state is `prompt` the browser's own prompt may be open and taking as long as the person likes,
 *  so no clock runs; the recogniser's own error or its audio start ends the wait. */
export function guardWanted(permission: string | null): boolean {
  return permission !== 'prompt';
}

/** One recognised phrase: the browser's text and whether it is settled. */
export interface Phrase { text: string; final: boolean }

/** What has been heard so far, as one string: settled phrases and the unsettled tail, joined with one space and trimmed. */
export function heardText(phrases: readonly Phrase[]): string {
  return phrases.map(p => p.text.trim()).filter(Boolean).join(' ');
}

/** The box after dictation: `base` (what was typed when listening began) followed by what has been heard, one space between (none when the box was empty or already ends in a space). When the result passes `max`
 *  the extra words are dropped (the cut falls on a word end, not inside a word) and `truncated` says so. Nothing heard leaves `base` exactly as it was. */
export function mergeDictation(base: string, heard: string, max: number): { text: string; truncated: boolean } {
  const add = heard.trim();
  if (!add) return { text: base, truncated: false };
  const joined = base + (base === '' || /\s$/.test(base) ? '' : ' ') + add;
  if (joined.length <= max) return { text: joined, truncated: false };
  const start = joined.length - add.length; // where the addition begins
  let cut = joined.slice(0, max);
  const midWord = joined.length > max && !/\s/.test(joined[max] ?? '') && !/\s$/.test(cut);
  if (midWord) {
    const room = cut.slice(start); // the part of the addition that fits
    const space = room.search(/\s\S*$/);
    if (space >= 0) cut = cut.slice(0, start + space);
    else if (base !== '') cut = base; // one long word that does not fit: drop it rather than cut it
  }
  if (cut.length > base.length) cut = base + cut.slice(base.length).replace(/\s+$/, '');
  return { text: cut, truncated: true };
}

/** The box was changed by something other than dictation: dictation wrote `lastWritten` and the box now says something else. */
export function typedSince(current: string, lastWritten: string): boolean {
  return current !== lastWritten;
}

/** The question box's placeholder: the hint about holding the button only where dictation works. */
export function placeholderFor(opts: { online: boolean; dictation: boolean }): string {
  if (!opts.online) return 'The assistant needs a connection';
  return opts.dictation ? 'Type, or hold the star and talk' : 'Ask about your training, food or exercises';
}

/** The words a screen reader hears from the mic button's live region. */
export function liveText(listening: boolean, stoppedAnnounce: boolean): string {
  return listening ? 'Listening' : stoppedAnnounce ? 'Stopped' : '';
}

export interface ListenTimers { wait(): void; start(): void; heard(): void; stop(): void }
/** The clocks of a listening session. `wait()` is called as the recogniser is started: the browser's permission prompt may stay up a long time and that is not silence, so only `onNoStart` runs (after 15 s) until `start()`
 *  is called when the microphone is really open. Then `onMax` after 60 s whatever happens, and `onSilence` after 8 s with nothing heard (`heard()` starts the 8 s again). Any one firing stops all. */
export function listenTimers(onMax: () => void, onSilence: () => void, onNoStart: () => void = () => {}, set = setTimeout, clear = clearTimeout): ListenTimers {
  let max: ReturnType<typeof setTimeout> | null = null;
  let quiet: ReturnType<typeof setTimeout> | null = null;
  let guard: ReturnType<typeof setTimeout> | null = null;
  const stopQuiet = () => { if (quiet !== null) clear(quiet); quiet = null; };
  const stopGuard = () => { if (guard !== null) clear(guard); guard = null; };
  const arm = () => { stopQuiet(); quiet = set(() => { api.stop(); onSilence(); }, SILENCE_MS); };
  const api: ListenTimers = {
    wait() { api.stop(); guard = set(() => { api.stop(); onNoStart(); }, START_GUARD_MS); },
    start() { stopGuard(); if (max !== null) clear(max); max = set(() => { api.stop(); onMax(); }, MAX_LISTEN_MS); arm(); },
    heard() { if (max !== null) arm(); },
    stop() { if (max !== null) clear(max); max = null; stopQuiet(); stopGuard(); },
  };
  return api;
}
