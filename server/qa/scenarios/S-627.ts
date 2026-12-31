import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-627', feature: 'AI assistant', title: 'When "milk" fits three saved foods the assistant asks one question naming them instead of picking one', persona: 'assistant-tester', brief: 'meal-assistant-draft', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Save four foods with calories and protein: "Honey cereal", "Whole milk", "Oat milk" and "Chocolate milk". Open the Progress tab and press the round assistant button ("Open the assistant").',
    'In "Your question" type "cereal with milk" and press "Send". Wait for the answer.',
    'Answer the question by typing "the oat milk" in the same box and pressing "Send".',
    'Read the card and press "Review in Combine foods".',
  ],
  expected: [
    'Step 2: the assistant asks one short question that names the choices (it mentions whole, oat and chocolate milk); no "Meal draft" card shows yet and it gives no calorie figure.',
    'Step 3: a "Meal draft" card appears that lists "Honey cereal" and "Oat milk" and neither of the other two milks.',
    'Step 4: Combine foods opens with "Honey cereal" and "Oat milk" in the list "Foods in this meal", with the note "Drafted by the assistant. Check the amounts, then Log." Nothing is logged.',
  ],
};

export default scenario;
