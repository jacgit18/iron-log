import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-515', feature: 'AI assistant', title: 'Draft a program: an exercise you already have is not added to your library twice', persona: 'assistant-tester', brief: 'ai-assistant-any-exercise', edge: true,
  steps: [
    'Needs the assistant key set on QA; this scenario spends real model money (about $0.10). Open the Assistant page and press "Draft a program".',
    'Type the goal "leg day: Leg extension, Leg Extension and a hip thrust" (Leg extension is already in this account\'s library), choose Days a week 3 and press "Draft it". If nothing shows a name like Leg extension, press "Discard" and try again with "legs, include leg extension".',
    'Wait for the card. Find the Leg extension row in each day it appears and read the "Save adds" line.',
    'Press "Save as a new program", then open Settings > Your exercises and look for Leg extension.'
  ],
  expected: [
    'Step 2: your request appears as a message and "Drafting your program…" shows.',
    'Step 3: the Leg extension row is marked "In your library" (never "Catalog" or "New, check this"), it appears once in a day, and its name is not in the "Save adds" line. If the draft has no other new exercise there is no "Save adds" line.',
    'Step 4: the saved line counts only the exercises that were really new; Leg extension is in the Exercises list once, with its old muscles, equipment and history unchanged.'
  ],
};

export default scenario;
