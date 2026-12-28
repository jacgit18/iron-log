import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-541', feature: 'Assistant dictation', title: 'On an iPhone, in Safari and in the installed app, the hold and the mic either work or the mic stays hidden', persona: 'assistant-tester', brief: 'ai-assistant-voice-dictation', device: true, edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY) and an iPhone. In Safari open the Progress tab, hold the round assistant button ("Open the assistant") for about a second, allow the microphone and speak; let go.',
    'Press the mic button ("Dictate"), say a few words and press "Stop dictating".',
    'Repeat steps 1 and 2 in the app installed to the Home Screen.',
  ],
  expected: [
    'Step 1: the chat opens with "Listening… release to stop" and your words appear in the box; on release listening stops.',
    'Step 2: the same result by tap.',
    'Step 3: either the same as Safari, or, if the installed app cannot do speech, the mic button disappears after the first try (the box hint may still say "Type, or hold the star and talk" until the app is reloaded) and typing still works. Note which happened.',
  ],
};

export default scenario;
