import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-530', feature: 'Assistant button', title: 'The chat names the screen you asked from and offers suggestions that fit it', persona: 'assistant-tester', brief: 'ai-assistant-floating-button',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Progress tab, press the round assistant button and read the line near the top of the chat and the "Try one of these" buttons. Close the chat.',
    'Open the Program tab, press the round button and read the same line and buttons. Close the chat.',
    'Open the Board and do the same.',
    'Open the Progress tab again, open the chat and press one suggestion.',
  ],
  expected: [
    'Step 1: a context line says you are asking from Progress (draft: exact sentence not checked), and the suggestions are ones about progress.',
    'Step 2: the line now says Program and the suggestions differ from Progress (Program ones include "Draft a program").',
    'Step 3: the line says Board and its suggestions differ from the other two.',
    'Step 4: the question is asked as written; the line is only a label and the answer is the same kind as before (nothing new is sent to the model).',
  ],
};

export default scenario;
