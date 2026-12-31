import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-514', feature: 'AI assistant', title: 'Draft a program with catalog or new exercises: Save adds them to your library with the program', persona: 'assistant-tester', brief: 'ai-assistant-any-exercise',
  steps: [
    'Needs the assistant key set on QA; this scenario spends real model money (about $0.10). Open the Assistant page and press "Draft a program".',
    'Type the goal "judo and jiu-jitsu, grip and pulling strength", choose Days a week 3 and press "Draft it". If the card has no row marked "Catalog" or "New, check this", press "Discard" and draft again with a goal such as "grappling, forearms and neck".',
    'Wait for the card. Read the rows of each day and the lines above "Save as a new program". Note the names in the "Save adds" line.',
    'Press "Save as a new program".',
    'Press "Open in the editor", then open Settings > Your exercises and look for the added names.'
  ],
  expected: [
    'Step 1: the form opens.',
    'Step 2: your request appears as a message and "Drafting your program…" shows while it works.',
    'Step 3: each exercise row has a pill: "In your library", "Catalog" or "New, check this". A "Catalog" or "New, check this" row has a muted line under it, "Catalog: " or "Proposed: " followed by its equipment and muscles. The card line reads "3 days, N exercises, from your library, the catalog and new ones" (naming only the kinds it uses). Above the buttons a line reads "Save adds n exercises to your library: " with those names, each once.',
    'Step 4: the card says "Saved as “… (draft)”. n exercises were added to your library. It is in your program library." (one added reads "1 exercise was added") and "To undo: delete the program, then delete the added exercises in Settings > Your exercises." The notice "Program created, n exercises added" shows. Save as a new program and Discard are gone.',
    'Step 5: the editor opens on the new program, and the added names are in the list of exercises. Programs A and B and the Board are unchanged.'
  ],
};

export default scenario;
