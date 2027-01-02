import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-789', feature: 'Shorter Log sheet', title: 'Cancel and Save set stay on screen, and a bad link, step or max inside a closed fold opens it with the message above them', persona: 'heavy-logger', brief: 'log-sheet-fold', edge: true,
  steps: [
    'Start with Heavy logger freshly reset, in a phone-width window (375 px). Open the Board on Day 2 and press Log on Kneeling Cable Ab Crunch. Look at the bottom of the sheet before scrolling.',
    'Press "Exercise setup", scroll to the end of the sheet, then scroll back to the top and down again slowly.',
    'In "Video link (optional)" type youtube.com/abc, press "Exercise setup" to close the fold, and press "Save set".',
    'Empty the link box. In the typed box under "Weight step (lb)" type 60, close the fold and press "Save set".',
    'Empty that box. In "Machine max (lb)" type abc, close the fold and press "Save set".',
    'Press "Cancel".',
  ],
  expected: [
    'Step 1: "Cancel" and "Save set" are fully on screen although the sheet is longer than the window.',
    'Step 2: "Cancel" and "Save set" stay at the bottom the whole time, and every field can be scrolled clear of them.',
    'Step 3: nothing is saved, the fold opens by itself, "Video link should start with http:// or https://" shows above "Cancel" and "Save set", and the cursor is in the link box, not hidden behind the buttons.',
    'Step 4: the fold opens again, "Enter a step above 0, up to 50, in 0.5 steps." shows above the buttons, and the cursor is in the typed weight step box.',
    'Step 5: the fold opens again, "Enter a max above 0, up to 2000, in 0.5 steps." shows above the buttons, and the cursor is in "Machine max (lb)".',
    'Step 6: the sheet closes and nothing was saved.',
  ],
};

export default scenario;
