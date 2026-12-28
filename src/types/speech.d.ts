// The few parts of the browser's speech recognition that TypeScript's DOM library lacks (brief ai-assistant-voice-dictation, ADR 181). Ours on purpose: no `@types` package. Only
// `hooks/useDictation.ts` touches the real thing; everything else works on the plain types in `lib/dictation.ts`.

interface SpeechRecognitionAlternativeLike { transcript: string }
interface SpeechRecognitionResultLike { isFinal: boolean; length: number; [index: number]: SpeechRecognitionAlternativeLike }
interface SpeechRecognitionResultsLike { length: number; [index: number]: SpeechRecognitionResultLike }
interface SpeechRecognitionResultEventLike { resultIndex: number; results: SpeechRecognitionResultsLike }
interface SpeechRecognitionErrorEventLike { error: string }

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  /** Fires once the microphone is open (after any permission prompt). */
  onaudiostart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((e: SpeechRecognitionResultEventLike) => void) | null;
  /** Some browsers fire this when sound or speech is first picked up. */
  onspeechstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

/** `window` as the speech engines expose themselves: standard in Chrome 2026, prefixed in Safari. */
interface SpeechWindow {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}
