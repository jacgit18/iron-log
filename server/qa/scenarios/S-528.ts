import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-528', feature: 'Assistant button', title: 'Closing and reopening the chat keeps the conversation; New conversation or a reload clears it', persona: 'assistant-tester', brief: 'ai-assistant-floating-button',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Progress tab, press the round assistant button and press the suggestion "Which exercises have stalled?". Wait for the answer.',
    'Close the chat ("Close the assistant"), open the Program tab, then press the round button again.',
    'Press "New conversation".',
    'In the box "Your question" type "Which exercises have stalled?" and press Send, wait for the answer, then reload the browser page and press the round button.',
  ],
  expected: [
    'Step 1: your question and the answer with its "Read" chips show.',
    'Step 2: the line says "Asking from Program", but the same question and answer from Progress are still there; nothing is asked again.',
    'Step 3: the conversation is gone and "Try one of these" is back.',
    'Step 4: your typed question and its answer show; after the reload the chat opens empty, with "Try one of these" (nothing was saved on the device).',
  ],
};

export default scenario;
