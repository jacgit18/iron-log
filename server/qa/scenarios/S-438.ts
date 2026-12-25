import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-438', feature: 'Stretches Occasional fold', title: 'A damaged remembered value for the Occasional fold means closed, with no error', persona: 'heavy-logger', brief: 'stretch-warmup-group-occasional', edge: true,
  steps: [
    'On a phone width, open Board > Stretches and open a day\'s Occasional row. In the browser tools, set the stored value ironlog:occfold:<day number, Sunday is 0> to the text {garbage.',
    'Reload and open Board > Stretches on that day.',
  ],
  expected: [
    'The stored value is replaced with the damaged text.',
    'The day\'s Occasional row is closed, the page shows no error, and opening it works as usual.',
  ],
};

export default scenario;
