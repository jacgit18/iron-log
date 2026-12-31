import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-691', feature: 'AI assistant', title: 'The assistant drafts a recipe from a sentence, with no number of its own', persona: 'assistant-tester', brief: 'recipe-draft',
  steps: [
    'Open the assistant and send: A high-protein chicken and rice bowl for two.',
    'Read the Recipe draft card and the assistant\'s reply.',
    'Tap Steps on the card to open them.',
  ],
  expected: [
    'Step 2: the reply is one or two short sentences, says the numbers on the card are an estimate to check and quotes no calorie, protein, carbohydrate or fat figure; the card shows a Recipe draft with a name, Serves 2, a list of ingredient lines that each have a quantity, and the badge Not saved yet.',
    'Step 2: the card says it is a draft the assistant wrote, not from a website or a book.',
    'Step 3: the method steps open as a numbered list.',
  ],
};

export default scenario;
