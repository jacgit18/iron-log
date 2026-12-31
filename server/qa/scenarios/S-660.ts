import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-660', feature: 'Picker filters', title: 'With a filter set and no text, the picker lists at most 30 matches and says to type to narrow', persona: 'heavy-logger', brief: 'picker-muscle-equipment-filters',
  steps: [
    'Draft: labels not checked. Sign in as Heavy logger on QA and open the picker that adds an exercise (Program tab, Add exercise).',
    'Leave the text box empty and choose a muscle with many exercises in Muscle (for example Back). Count the rows and read the line under them.',
    'Type a few letters of one exercise name in the text box.',
    'Choose a muscle and an equipment that no exercise has together (try Calves with Barbell; if one matches, try another pair).',
  ],
  expected: [
    'No more than 30 rows show, and a line "Type to narrow" appears under them because more exist.',
    'The list narrows to the matching exercises; the typed name and the Muscle filter both apply at once.',
    'With no exercise matching, the list shows "No match. Clear a filter, or create a new exercise."',
  ],
};

export default scenario;
