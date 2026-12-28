import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DICTATION_MESSAGES, heardText, listenTimers, liveText, guardWanted, MAX_LISTEN_MS, mergeDictation, placeholderFor, problemOf, SILENCE_MS, START_GUARD_MS, typedSince } from './dictation.js';

describe('mergeDictation', () => {
  it('an empty box gets the words as they are', () => {
    expect(mergeDictation('', 'how is my bench', 1000)).toEqual({ text: 'how is my bench', truncated: false });
  });
  it('existing text keeps its place and one space joins the words', () => {
    expect(mergeDictation('Hello', 'how is my bench', 1000).text).toBe('Hello how is my bench');
    expect(mergeDictation('Hello ', 'there', 1000).text).toBe('Hello there');
    expect(mergeDictation('Hello\n', 'there', 1000).text).toBe('Hello\nthere');
  });
  it('interim text is replaced by the final text, not added to it', () => {
    const interim = mergeDictation('Q:', 'how is', 1000).text;
    const final = mergeDictation('Q:', 'how is my bench', 1000).text;
    expect(interim).toBe('Q: how is');
    expect(final).toBe('Q: how is my bench');
  });
  it('nothing heard leaves the box exactly as it was', () => {
    expect(mergeDictation('Hello ', '   ', 1000)).toEqual({ text: 'Hello ', truncated: false });
    expect(mergeDictation('', '', 10)).toEqual({ text: '', truncated: false });
  });
  it('stops at the box limit on a word end and says so', () => {
    expect(mergeDictation('abc', 'def ghi', 10)).toEqual({ text: 'abc def', truncated: true });
    expect(mergeDictation('abc', 'def ghijkl', 10)).toEqual({ text: 'abc def', truncated: true });
    expect(mergeDictation('abc', 'def ghi', 11)).toEqual({ text: 'abc def ghi', truncated: false });
  });
  it('a word that does not fit at all is dropped, and typed text is never cut', () => {
    expect(mergeDictation('abcdef', 'longword', 10)).toEqual({ text: 'abcdef', truncated: true });
    expect(mergeDictation('abcdefghij', 'more', 10)).toEqual({ text: 'abcdefghij', truncated: true });
    expect(mergeDictation('', 'verylongword', 5)).toEqual({ text: 'veryl', truncated: true });
  });
  it('the result never passes the limit', () => {
    for (const max of [1, 5, 9, 20]) expect(mergeDictation('a', 'cd ef gh ij kl mn op', max).text.length).toBeLessThanOrEqual(max);
  });
});

describe('heardText', () => {
  it('joins settled phrases and the unsettled tail with single spaces', () => {
    expect(heardText([{ text: ' how is ', final: true }, { text: '', final: true }, { text: 'my bench', final: false }])).toBe('how is my bench');
    expect(heardText([])).toBe('');
  });
});

describe('problemOf and the message table', () => {
  it('maps each browser error code to one plain message', () => {
    expect(problemOf('not-allowed')).toBe('permission');
    expect(problemOf('service-not-allowed')).toBe('permission');
    expect(problemOf('no-speech')).toBe('nothing');
    expect(problemOf('network')).toBe('offline');
    expect(problemOf('audio-capture')).toBe('microphone');
    expect(problemOf('language-not-supported')).toBe('failed');
    expect(problemOf('aborted')).toBeNull(); // we stopped it ourselves
  });
  it('every problem has a message, none is empty, and the permission one says where to allow it', () => {
    for (const [k, v] of Object.entries(DICTATION_MESSAGES)) expect(v.length, k).toBeGreaterThan(10);
    expect(DICTATION_MESSAGES.permission).toMatch(/settings/);
    expect(DICTATION_MESSAGES.offline).toMatch(/connection/);
  });
});

describe('small helpers', () => {
  it('typing is a change the dictation did not write', () => {
    expect(typedSince('abc', 'abc')).toBe(false);
    expect(typedSince('abcd', 'abc')).toBe(true);
  });
  it('the placeholder gives the hint only where dictation works and the chat is online', () => {
    expect(placeholderFor({ online: true, dictation: true })).toBe('Type, or hold the star and talk');
    expect(placeholderFor({ online: true, dictation: false })).toBe('Ask about your training, food or exercises');
    expect(placeholderFor({ online: false, dictation: true })).toBe('The assistant needs a connection');
  });
  it('the live region says Listening, then Stopped once, then nothing', () => {
    expect(liveText(true, false)).toBe('Listening');
    expect(liveText(false, true)).toBe('Stopped');
    expect(liveText(false, false)).toBe('');
  });
});

describe('listenTimers', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it('8 s of silence ends it with the silence callback', () => {
    const max = vi.fn(), quiet = vi.fn();
    (() => { const t = listenTimers(max, quiet); t.wait(); t.start(); })();
    vi.advanceTimersByTime(SILENCE_MS - 1); expect(quiet).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1); expect(quiet).toHaveBeenCalledTimes(1);
    expect(max).not.toHaveBeenCalled();
  });
  it('hearing something restarts the 8 s, and 60 s ends it whatever happens', () => {
    const max = vi.fn(), quiet = vi.fn();
    const t = listenTimers(max, quiet); t.wait(); t.start();
    for (let i = 0; i < 12; i++) { vi.advanceTimersByTime(SILENCE_MS - 1000); t.heard(); }
    expect(quiet).not.toHaveBeenCalled();
    expect(max).toHaveBeenCalledTimes(1); // 12 x 7 s passed 60 s
    expect(MAX_LISTEN_MS).toBe(60_000);
  });
  it('a microphone that opens late (a permission prompt past 8 s) is not silence', () => {
    const max = vi.fn(), quiet = vi.fn(), none = vi.fn();
    const t = listenTimers(max, quiet, none); t.wait();
    vi.advanceTimersByTime(SILENCE_MS + 4000); // the prompt is still up
    expect(quiet).not.toHaveBeenCalled(); expect(none).not.toHaveBeenCalled();
    t.start(); // the microphone opens
    vi.advanceTimersByTime(SILENCE_MS - 1); expect(quiet).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1); expect(quiet).toHaveBeenCalledTimes(1);
    expect(none).not.toHaveBeenCalled();
  });
  it('a recogniser that never opens ends after 15 s with the no-start callback only', () => {
    const max = vi.fn(), quiet = vi.fn(), none = vi.fn();
    listenTimers(max, quiet, none).wait();
    vi.advanceTimersByTime(START_GUARD_MS - 1); expect(none).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1); expect(none).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(MAX_LISTEN_MS); expect(quiet).not.toHaveBeenCalled(); expect(max).not.toHaveBeenCalled();
  });
  it('the start guard runs unless the permission prompt may be open', () => {
    expect(guardWanted('prompt')).toBe(false);
    for (const state of ['granted', 'denied', null]) expect(guardWanted(state)).toBe(true);
  });
  it('with the prompt open (no wait() armed) nothing fires and nothing is said, even after 20 s', () => {
    const max = vi.fn(), quiet = vi.fn(), none = vi.fn();
    listenTimers(max, quiet, none); // the hook arms no guard while the permission state is `prompt`
    vi.advanceTimersByTime(20_000);
    expect(max).not.toHaveBeenCalled(); expect(quiet).not.toHaveBeenCalled(); expect(none).not.toHaveBeenCalled();
  });
  it('the guard message never blames another app', () => {
    expect(DICTATION_MESSAGES.noStart).toBe('Dictation didn’t start. Try again.');
  });
  it('stop clears both clocks', () => {
    const max = vi.fn(), quiet = vi.fn();
    const t = listenTimers(max, quiet); t.wait(); t.start(); t.stop();
    vi.advanceTimersByTime(MAX_LISTEN_MS * 2);
    expect(max).not.toHaveBeenCalled(); expect(quiet).not.toHaveBeenCalled();
    t.heard(); vi.advanceTimersByTime(SILENCE_MS * 2); expect(quiet).not.toHaveBeenCalled(); // a late heard() after stop starts nothing
  });
});
