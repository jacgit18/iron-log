import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-423', feature: 'AI assistant', title: 'Open the Assistant from the round button on Program; it has its own address, Back goes up and a reload reopens it', persona: 'assistant-tester', brief: 'ai-assistant',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Program tab and find the round assistant button at the bottom-right (a gold spark on a dark circle, no words).',
    'Press the assistant button and look at the address bar and the page.',
    'Read the greeting, the line under it, the small line under the question box and the note at the bottom of the conversation.',
    'Reload the browser page.',
    'Press the Back arrow button named "Back" at the top of the page.',
  ],
  expected: [
    'Step 1: the button is a spark icon with no words (a screen reader calls it "Open the assistant"), and it sits clear of the tab bar.',
    'Step 2: the address ends in #/assistant and the page has the heading "Assistant" and a box named "Your question" (placeholder "Ask about your program or your log") with a round button named "Send" that is disabled while the box is empty. Under "Try one of these" (no colon) there are five rows, the first "Which exercises have stalled?" and the last "Draft a program".',
    'Step 3: the line under the box reads "Your questions and the data each answer needs are sent to Anthropic; your name and email are not." and a small note, visible with no fold to open, reads "It can draft a program using your library, the exercise catalog and a few new exercises it proposes; you may save or discard it, and it changes nothing by itself. Save adds the catalog and new exercises to your library. A draft request sends your library’s exercise names, the words it searches the catalog for and the answers you give. It is not medical advice."',
    'Step 4: the Assistant page opens again (no empty or Board screen), with no conversation on it.',
    'Step 5: you are back on the Program tab and the address ends in #/program.',
  ],
};

export default scenario;
