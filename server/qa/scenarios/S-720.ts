import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-720', feature: 'AI assistant', title: 'A chat made in one browser is in History in another signed in to the same account', persona: 'assistant-tester', brief: 'assistant-history-sync',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Sign in as Assistant tester in two browsers (call them 1 and 2). In browser 1 open the assistant, press "History" and, if "Clear all" is shown, press it, then "Clear all history". Press "Back to the chat".',
    'In browser 1 tick the box about Anthropic if it is not ticked, press the suggestion "Which exercises have stalled?" (or type it in "Your question" and press "Send") and wait for the answer.',
    'Reload browser 2 (again after a few seconds if needed), open the assistant, press "History" and press the row "Which exercises have stalled?".',
    'In browser 2 tick the box about Anthropic if it is not ticked, type "And which one is closest to moving?" in "Your question", press "Send" and wait for the answer.',
    'Reload browser 1, open the assistant, press "History" and open the row again.',
  ],
  expected: [
    'Step 2: the question and an answer show in the chat; a real model answers, so the wording varies.',
    'Step 3: History in browser 2 has the row "Which exercises have stalled?" under "Today", and pressing it shows the same question and answer.',
    'Step 4: the new question and answer are added under the first ones.',
    'Step 5: browser 1 shows one row for that conversation, not two, and it holds both questions and both answers.',
  ],
};

export default scenario;
