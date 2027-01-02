import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-796', feature: 'AI assistant', title: 'A recipe the assistant writes cooks with a saved appliance and mode', persona: 'founder', brief: 'assistant-my-kitchen',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open Settings, press App and find "My kitchen". Make it hold one appliance only, Air fryer oven, with the modes "Air Fry" and "Bake" on, and an empty "Anything else (optional)" field. Wait a few seconds.',
    'Open the Progress tab and press the round assistant button ("Open the assistant"). If the box starting "I agree that my questions" is not ticked, tick it. Press "New conversation" if an earlier chat shows.',
    'In the box "Your question" type "Write me a recipe for chicken wings" and press the arrow button ("Send"). Wait for the recipe. Do not save it. If no recipe card comes, ask once more.',
    'Afterwards remove the appliance in "My kitchen".',
  ],
  expected: [
    'Step 3: the recipe steps cook the wings in the air fryer oven with "Air Fry" or "Bake", and use no mode it was not given, such as "Air Broil" or "Broil".',
  ],
};

export default scenario;
