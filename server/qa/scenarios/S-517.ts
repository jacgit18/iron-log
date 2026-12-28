import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-517', feature: 'AI assistant', title: 'The question box grows to four rows and the characters-left count shows only under 50 left', persona: 'assistant-tester', brief: 'ai-assistant-chat-restyle-history', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); nothing is sent in this scenario. Open the Assistant page (Program tab, "Ask the assistant"). Look at the box "Your question" and at the round button beside it.',
    'Click "Your question" and type one short word, then look under the box.',
    'Type six short lines, pressing Enter after each (Enter starts a new line; it does not send).',
    'Select all, delete, then paste a block of text of about 960 characters (copy any long page text first, then paste until the box stops filling) and look under the box.',
    'Paste more text so the box is full, then delete the text.',
  ],
  expected: [
    'Step 1: the box is one line high and rounded; the round button beside it is named "Send" (an arrow, no visible word) and is disabled while the box is empty. No "characters left" text is shown.',
    'Step 2: still one line, and no "characters left" text is shown. "Send" is enabled.',
    'Step 3: the box grows with each line up to four rows, then stops growing and scrolls inside; Send stays in place beside it.',
    'Step 4: the text at about 960 characters shows a count under the box such as "40 characters left"; with 50 or more left nothing was shown.',
    'Step 5: the box takes only the first 1,000 characters and the count reads "0 characters left"; after deleting the text the count disappears again and the box shrinks back to one line.',
  ],
};

export default scenario;
