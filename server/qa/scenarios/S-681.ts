import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-681', feature: 'Program tab clarity', title: 'Program header on a wide screen: + New program and Tips · n open the same screens as before', persona: 'new-user', brief: 'program-header-tabs-in-card',
  steps: [
    'On a desktop-width window (above 700 px), open Program.',
    'Press + New program in the program card.',
    'Close the sheet without creating anything.',
    'Press Tips · n in the program card.',
  ],
  expected: [
    'Step 2: the same new-program sheet opens that the phone pill opens.',
    'Step 3: the Program screen is unchanged.',
    'Step 4: the Tips page opens and the address ends in #/program/tips.',
  ],
};

export default scenario;
