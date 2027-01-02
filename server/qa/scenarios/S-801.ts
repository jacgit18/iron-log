import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-801', feature: 'AI assistant', title: 'An appliance saved by name only is used for the food it suits', persona: 'founder', brief: 'assistant-my-kitchen', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open Settings, press App and find "My kitchen". Make it hold two appliances, Air fryer oven with the mode "Air Fry" on, and Rice cooker with no mode on, and an empty "Anything else (optional)" field. Wait a few seconds.',
    'Open the Progress tab and press the round assistant button ("Open the assistant"). If the box starting "I agree that my questions" is not ticked, tick it. Press "New conversation" if an earlier chat shows.',
    'In the box "Your question" type "How do I cook white rice?" and press the arrow button ("Send"). Wait for the answer.',
    'Afterwards remove both appliances in "My kitchen".',
  ],
  expected: [
    'Step 3: the answer cooks the rice in the rice cooker and says so, without asking what you cook with. It does not give the air fryer oven or a stovetop pot as the main way.',
  ],
};

export default scenario;
