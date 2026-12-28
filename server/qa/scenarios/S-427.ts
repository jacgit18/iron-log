import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-427', feature: 'AI assistant', title: 'Type your own question about personal bests and read what it checked', persona: 'assistant-tester', brief: 'ai-assistant',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Assistant page (press the round assistant button at the bottom-right).',
    'Click the box "Your question" and type "What are my recent personal bests?". Note the line under the box.',
    'Press "Send" (or Ctrl+Enter in the box).',
    'Read the answer and the "Read:" chips.',
  ],
  expected: [
    'Step 2: the line under the box reads "1000 characters left" before you type and a smaller number after.',
    'Step 3: the box empties, your question shows under "You", and a status line shows until the answer arrives.',
    'Step 4: the answer names exercises with weights from the log, and the "Read:" line includes the chip "your recent bests". If the model asked for more than one tool, each chip appears once.',
  ],
};

export default scenario;
