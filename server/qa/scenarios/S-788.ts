import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-788', feature: 'Shorter Log sheet', title: 'Exercise setup is in a closed fold, and saving without opening it leaves the link, equipment, step and max as they were', persona: 'heavy-logger', brief: 'log-sheet-fold',
  steps: [
    'Start with Heavy logger freshly reset. Open the Board on Day 2 and press Log on Kneeling Cable Ab Crunch. Look at the sheet before pressing anything.',
    'Press "Exercise setup". In "Video link (optional)" type https://youtu.be/abc123, tap the 10 chip under "Weight step (lb)" and type 200 in "Machine max (lb)". Note what "Equipment" shows. Untick "Check off the card" and press "Save set".',
    'Press Log on the same card again. Change the weight of set 1 to 55, then press the button under the sets that starts "Fill last:".',
    'Without pressing "Exercise setup", untick "Check off the card" and press "Save set".',
    'Reload the page, press Log on the same card and press "Exercise setup".',
  ],
  expected: [
    'Step 1: "Exercise setup" is closed and no video link, equipment, weight step, machine max or default-phase box shows. Target, Phase, 1RM (lb), Date, the sets, Note and "Check off the card" are all outside the fold. The Recent table sits above "Cancel" and "Save set".',
    'Step 2: the fold shows Video link (optional), Equipment, Weight step (lb), Machine max (lb), "Make this phase the default for this slot" and "Make this phase the default for Kneeling Cable Ab Crunch on cards with no phase of their own". The sheet saves and closes.',
    'Step 3: "Exercise setup" is closed again. The "Fill last:" button is under the sets, not beside "Cancel" and "Save set", and pressing it puts the last session\'s numbers back in the sets (set 1 is no longer 55).',
    'Step 5: the link is still https://youtu.be/abc123, "Equipment" reads as in step 2, the weight step is 10 and "Machine max (lb)" is 200.',
  ],
};

export default scenario;
