import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-485', feature: 'Edit a stretch from its row', title: 'Tap a stretch name on the Board to open Edit stretch, filled in (draft: not walked in the app yet)', persona: 'recipe-collector', brief: 'stretch-row-edit',
  steps: [
    'Open Board on a phone-width window and pick the Tuesday day tab.',
    'Scroll below the workout cards to the Post-workout section. If the Back group is closed, press its header to open it.',
    'Press the name Crab Position (its button is named "Edit Crab Position").',
    'Read the form, then change Name to Crab Changed and press Cancel.',
    'Widen the window to desktop width, press the name Crab Position in any day column, read the form again and press Cancel.',
  ],
  expected: [
    'The Back group lists Crab Position with its name drawn as a button.',
    'A form opens titled Edit stretch. Name reads Crab Position, Video link (optional) holds https://youtu.be/2AWWezRz3cI, Group reads Back, Phase has Static highlighted, How often reads Every day, Note (optional) reads "Flow into it from the reverse plank", and an Order on the board row shows Up and Down buttons. Save, Cancel and Delete are at the bottom.',
    'Cancel closes the form, the row still reads Crab Position (not Crab Changed), and the focus ring is back on the Crab Position name.',
    'On desktop width the same form opens with the same values, and Cancel closes it with nothing changed.',
  ],
};

export default scenario;
