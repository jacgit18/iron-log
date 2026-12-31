import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-641', feature: 'Cardio zones', title: 'A max heart rate that is not a whole number from 100 to 230 is refused with a sentence and not saved', persona: 'paid-monthly', brief: 'cardio-zones', edge: true,
  steps: [
    'Open the Settings tab, find "Max heart rate (bpm)" and type 19.5.',
    'Replace it with 99.',
    'Replace it with 231.',
    'Replace it with 190, then reload the page and open the Settings tab.',
  ],
  expected: [
    'Step 1: the line reads "Use a whole number of beats per minute, with no spaces, letters or decimal point."',
    'Step 2: the line reads "A max heart rate is between 100 and 230 bpm."',
    'Step 3: the line reads "A max heart rate is between 100 and 230 bpm."',
    'Step 4: the line reads "Using 190." and after the reload the box holds 190, not 19.5, 99 or 231.',
  ],
};

export default scenario;
