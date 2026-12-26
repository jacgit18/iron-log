import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-395', feature: 'History step name', title: 'A long step name wraps and a name with tags is shown as plain text', persona: 'superset-builder', brief: 'history-step-name', edge: true,
  steps: [
    'Program tab. Press + Add exercise. In the Exercise box type "Row Progression". Tap the bar "Progression steps (optional)".',
    'Type "<b>Band-assisted pull-up, a very long step name</b>" in "Step 1 name" and "Ring row" in "Step 2 name". Tick Day 1 to Day 7 and press Save.',
    'Board tab. On today\'s day tick "Mark Row Progression done".',
    'Progress tab. Under Exercises press Exercise charts (on a wide screen the cards are already there) and tap the Row Progression card. Do this on a phone.',
    'Look at the Step cell of the row, then scroll the sheet sideways.',
  ],
  expected: [
    'The Step cell reads <b>Band-assisted pull-up, a very long step name</b> with the angle brackets visible: it is not shown bold.',
    'The long name wraps onto more lines inside its card; no part of it is cut off or runs past the edge of the sheet.',
    'The sheet does not scroll sideways.',
  ],
};

export default scenario;
