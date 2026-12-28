import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-526', feature: 'Assistant button', title: 'The assistant button opens the chat over the screen: a sheet on a phone, a right-hand panel from 700 px, and the screen behind stays put', persona: 'assistant-tester', brief: 'ai-assistant-floating-button',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). On a phone, or a window narrower than 700 px, open the Progress tab, scroll down a little and note the address bar.',
    'Press the round assistant button ("Open the assistant").',
    'Look at the screen behind the chat and at the address bar.',
    'Close the chat with its close button ("Close the assistant", an X at the top right of the chat).',
    'Widen the window to a desktop width (above 700 px), stay on Progress and press the round button again.',
    'Close the chat again.',
  ],
  expected: [
    'Step 2: the chat opens as a bottom sheet about 85% of the screen high, with the heading "Assistant", the line "Asking from Progress", the box labelled "Your question" and the "Try one of these" buttons; the Progress tab is still drawn behind a dark scrim.',
    'Step 3: the address is the same as in step 1 (it does not become #/assistant) and the Progress screen behind has not jumped.',
    'Step 4: the sheet closes and Progress is at the same scroll position as before.',
    'Step 5: the chat opens as a panel on the right edge, about 380 px wide and the full height, over the page (the page is not pushed over and keeps its width), with a scrim over the rest.',
    'Step 6: the panel closes and the page is as before.',
  ],
};

export default scenario;
