import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-723', feature: 'AI assistant', title: 'Wings for a protein target get a rough labelled range, but no sum is done on what is left today', persona: 'diet-on-target', brief: 'assistant-cooking-help',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Progress tab and press the round assistant button ("Open the assistant"). If the box starting "I agree that my questions" is not ticked, tick it.',
    'In the box "Your question" type "How many chicken wings do I need to eat to get 125 g of protein?" and press the arrow button ("Send"). Wait for the answer.',
    'Press "New conversation", type "How many wings do I need to hit the protein I have left today?" and send it.',
  ],
  expected: [
    'Step 2: the answer gives a range of wings, calls it an estimate or rough, and says it counts the meat and not the bone. It does not refuse.',
    'Step 3: the answer may quote the protein figures the app holds for today, but gives no number of wings worked out from what is left.',
  ],
};

export default scenario;
