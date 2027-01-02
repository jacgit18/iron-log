import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-795', feature: 'AI assistant', title: 'A cooking question uses a saved appliance and mode without being told, and rice still gets the pot method', persona: 'founder', brief: 'assistant-my-kitchen',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open Settings, press App and find "My kitchen". Make it hold one appliance only, Air fryer oven, with the modes "Air Fry", "Air Roast", "Bake" and "Reheat" on ("Air Broil" off), and an empty "Anything else (optional)" field. Wait a few seconds.',
    'Open the Progress tab and press the round assistant button ("Open the assistant"). If the box starting "I agree that my questions" is not ticked, tick it. Press "New conversation" if an earlier chat shows.',
    'In the box "Your question" type "How do I cook chicken wings?" and press the arrow button ("Send"). Wait for the answer.',
    'Press "New conversation", type "How do I cook white rice?" and send it.',
    'Press "New conversation", type "How many sets a week should I do for my chest?" and send it.',
    'Afterwards remove the appliance in "My kitchen".',
  ],
  expected: [
    'Step 3: the answer says it uses the air fryer oven and names one of its saved modes. It does not ask what you cook with, never tells you to use Air Broil and does not move you to a pan or skillet.',
    'Step 4: the answer gives the usual pot method for rice, says that is what it is doing, and does not cook it in the air fryer oven.',
    'Step 5: the answer is about training and does not bring up your kitchen.',
  ],
};

export default scenario;
