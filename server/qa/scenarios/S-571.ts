import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-571', feature: 'Receipt tidy names', title: 'A clashing name and a Food you edited', persona: 'new-user', brief: 'receipt-tidy-names', edge: true,
  steps: [
    'Make two items from a receipt. Edit the Food of one (change its type or add calories) in Foods.',
    'In Tidy names type the first item\'s name into the second row, and a new name into the first row, then Save.',
    'Fix the second row with another name and save again.',
  ],
  expected: [
    'The clashing row says "That item is already in this store\'s list." and the other row still saves.',
    'The item whose Food you edited is renamed but its Food keeps its own name.',
    'The second save renames the remaining item and its untouched Food.',
  ],
};

export default scenario;
