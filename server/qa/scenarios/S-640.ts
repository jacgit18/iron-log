import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-640', feature: 'Cardio zones', title: 'A max heart rate typed in Settings saves as you type, survives a reload and clears', persona: 'paid-monthly', brief: 'cardio-zones',
  steps: [
    'Open the Settings tab and find the "Max heart rate" panel. Read the line under the box.',
    'Type 190 in "Max heart rate (bpm)". Read the line under the box.',
    'Reload the page, open the Settings tab and look at the box.',
    'Press "Clear".',
  ],
  expected: [
    'Step 1: the panel says zones are estimates for training, not medical advice, and the line reads "Not set. Add it to see the bpm band of a Zone target." (if the account has logged a max heart rate before, it instead reads "Using <number>, the highest max heart rate you logged. Type your own to replace it.").',
    'Step 2: the line reads "Using 190." with no Save button needed.',
    'Step 3: the box still holds 190.',
    'Step 4: the box is empty and the line goes back to its "Not set." (or "the highest max heart rate you logged") wording.',
  ],
};

export default scenario;
