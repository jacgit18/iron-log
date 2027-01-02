import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-503', feature: 'AI assistant', title: 'Draft a program: the chip opens the request form, the avoid note stops at 200 characters and Cancel returns focus to the chip', persona: 'assistant-tester', brief: 'ai-assistant-phase-2',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Assistant page (press the round assistant button at the bottom-right).',
    'Press "Draft a program" next to the suggested questions.',
    'In "Things to avoid (optional)" type or paste 250 characters.',
    'Press "Cancel".'
  ],
  expected: [
    'Step 1: an empty conversation with "Try one of these" (no colon) and the "Draft a program" row after the four question rows.',
    'Step 2: a sheet titled "Draft a program" opens with Goal, Days a week, Session length, the equipment ticks of your library, Things to avoid (optional), the line "Sent to Anthropic with this request: your answers here, this conversation so far, your library\'s exercises (names, equipment and muscles), anything saved under My kitchen and, if you start from Program A or B, that program\'s days, exercises, sets and reps. The request and reply are kept in History." and the cost "about $0.10"; buttons Cancel and Draft it.',
    'Step 3: the box stops at 200 characters and the counter reads "0 characters left".',
    'Step 4: the sheet closes, nothing is sent, and the "Draft a program" button has the focus ring.'
  ],
};

export default scenario;
