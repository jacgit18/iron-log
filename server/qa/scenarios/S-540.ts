import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-540', feature: 'Assistant dictation', title: 'On a real Android phone in Chrome, hold the round button, say a question, fix a word and send it; reduced motion shows no pulse', persona: 'assistant-tester', brief: 'ai-assistant-voice-dictation', device: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY), an Android phone with Chrome and a connection. Open the Progress tab and hold your thumb on the round assistant button ("Open the assistant") for about a second, allow the microphone at the first prompt, and say "which exercises have stalled" while holding.',
    'Lift your thumb, fix one word by typing in the box "Your question", and press "Send".',
    'Press the mic button ("Dictate") and say a few words, then press "Stop dictating".',
    'Turn on the phone\'s "Remove animations" (reduced motion), hold the button again and look at the listening look.',
  ],
  expected: [
    'Step 1: the phone gives a short buzz when listening starts, the chat opens with "Listening… release to stop" and your words appear live; no text-select handles or context menu appear.',
    'Step 2: listening stops on release, the words stay, and only "Send" sends them; the question is asked as written.',
    'Step 3: the mic starts and stops listening without asking for the microphone again; the line reads "Listening… tap the mic to stop".',
    'Step 4: the listening look is a static ring with the word "Listening", not a pulse.',
  ],
};

export default scenario;
