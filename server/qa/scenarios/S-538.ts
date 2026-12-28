import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-538', feature: 'Assistant dictation', title: 'Listening stops when you type in the box, close the chat or change screen, and the words already in the box stay', persona: 'assistant-tester', brief: 'ai-assistant-voice-dictation', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY), Chrome or Safari with a microphone and the microphone allowed. Open the chat, press "Dictate" and say a few words, then type "x" with the keyboard while it is still listening.',
    'Press "Dictate" again and say a few more words, then close the chat ("Close the assistant") while it is listening. Press the round button again.',
    'Press "Dictate", say a few words, then press the browser Back button or switch to another tab of the app.',
    'Press "Dictate" and switch to another browser tab or app for a few seconds, then come back.',
  ],
  expected: [
    'Step 1: the moment you type, the "Listening…" line goes away and the button is named "Dictate" again; the box holds the words heard so far plus your "x".',
    'Step 2: the chat closes and listening stops; when you reopen it the box keeps the words already there and nothing is listening (no "Listening…" line).',
    'Step 3: listening stops and the chat is on the new screen without listening; the box keeps the words.',
    'Step 4: listening has stopped when you come back (the page was hidden); the words stay and nothing was sent.',
  ],
};

export default scenario;
