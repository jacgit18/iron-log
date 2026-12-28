import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-535', feature: 'Assistant dictation', title: 'A tap on the round button opens the chat and never listens; holding it for half a second opens the chat and listens until you let go', persona: 'assistant-tester', brief: 'ai-assistant-voice-dictation',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY), Chrome or Safari with a microphone (a desktop mouse works: hold the left button), and a connection. Open the Progress tab and tap the round assistant button ("Open the assistant") quickly. Close the chat ("Close the assistant").',
    'Press and hold the round button for about a second, allow the microphone if asked, and say "which exercises have stalled" while still holding.',
    'Look at the screen while holding, then let go.',
    'Press and hold the round button, move the pointer or finger about 20 px away before half a second has passed, then let go.',
  ],
  expected: [
    'Step 1: the chat opens as before and nothing listens: no "Listening…" line and the mic button reads "Dictate".',
    'Step 2: after about half a second the chat opens with the line "Listening… release to stop" above the box, and your words appear in the box "Your question" while you speak.',
    'Step 3: on release listening stops, the line goes away, the words stay in the box, nothing is sent and the chat stays open; no text selection, context menu or second click happened.',
    'Step 4: the chat does not open and nothing listens (a move of more than 10 px before the half second is a scroll, not a hold).',
  ],
};

export default scenario;
