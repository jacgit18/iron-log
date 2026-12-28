import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-425', feature: 'AI assistant', title: 'Ask which exercises have stalled; the answer names the lift the app already calls stalled and says what it read', persona: 'assistant-tester', brief: 'ai-assistant',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Assistant sheet (press the round assistant button at the bottom-right).',
    'Press the suggestion "Which exercises have stalled?" and watch the line under your question while it works.',
    'Read the answer and the "Read" chips under it.',
  ],
  expected: [
    'Step 2: your question appears as a dark bubble (the "You" label is for screen readers only) and a status line such as "Checking your program…" or "Reading which lifts have stalled…" shows until the answer arrives.',
    'Step 3: the answer lists Leg extension at 100 lb as stalled (three weeks at the same weight, this account\u2019s one stalled lift); it does not list cable crunch, which is the lift the Board suggests going up on. Under the answer a "Read" line has the chip "which lifts have stalled".',
  ],
};

export default scenario;
