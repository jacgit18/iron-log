import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-558', feature: 'ai-assistant-general', title: 'A question about your own sets still shows numbers read from your log', persona: 'assistant-tester', brief: 'ai-assistant-general-fitness',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Progress tab and press the round assistant button ("Open the assistant").',
    'In the box "Your question" type "How many sets did I do for back last month?" and press "Send". Wait for the answer.',
    'Read the answer and the line under it, then compare one number with the Progress tab.',
  ],
  expected: [
    'Step 2: while it works the line "Reading ..." names what it looks at (for example "Reading sets by muscle…"), then an answer appears.',
    'Step 3: the answer gives set counts for your back muscles (or says plainly that your log shows nothing for last month); it does not call them general information. Under it is a small "Read" line with at least one chip such as "sets by muscle". A number it gives matches what the app shows for you, and it does not give a figure about you that the app does not have.',
  ],
};

export default scenario;
