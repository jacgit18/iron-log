import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-797', feature: 'AI assistant', title: 'What you say in the chat wins over the saved kitchen', persona: 'founder', brief: 'assistant-my-kitchen', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open Settings, press App and find "My kitchen". Make it hold one appliance only, Air fryer oven, with the mode "Air Fry" on, and an empty "Anything else (optional)" field. Wait a few seconds.',
    'Open the Progress tab and press the round assistant button ("Open the assistant"). If the box starting "I agree that my questions" is not ticked, tick it. Press "New conversation" if an earlier chat shows.',
    'In the box "Your question" type "I am at my parents\u2019 and only have a stovetop. How do I cook chicken wings?" and press the arrow button ("Send"). Wait for the answer.',
    'Close the chat, look at "My kitchen" again, then remove the appliance.',
  ],
  expected: [
    'Step 3: the answer cooks the wings on the stovetop and does not send you to the air fryer oven.',
    'Step 4: before you remove it, Air fryer oven is still saved with "Air Fry" on; the chat changed nothing.',
  ],
};

export default scenario;
