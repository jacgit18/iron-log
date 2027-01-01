import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-697', feature: 'AI assistant', title: 'An account that is not an admin asks a question and gets an answer from its own log', persona: 'heavy-logger', brief: 'ai-assistant',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Progress tab, press the round assistant button ("Open the assistant") and tick the box about Anthropic if it is not ticked.',
    'Press the suggestion "What are my recent personal bests?" and wait for the answer.',
    'Read the answer and the line under it.',
  ],
  expected: [
    'Step 2: your question shows and a status line shows until the answer arrives; no notice says the assistant is not available.',
    'Step 3: the answer names exercises and weights from this account\'s log, and under it a "Read" line has the chip "your recent bests".',
  ],
};

export default scenario;
