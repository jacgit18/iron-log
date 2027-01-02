import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-802', feature: 'AI assistant', title: 'My kitchen: appliances, their modes and "Anything else (optional)" are still there after a reload', persona: 'lifetime', brief: 'assistant-my-kitchen',
  steps: [
    'Open Settings, press App in the row of group buttons and find the panel "My kitchen" under Recommended amounts. If it already lists an appliance or a note, remove each appliance and clear "Anything else (optional)" first.',
    'Press "Add appliance", name it Air fryer oven and press the mode buttons "Air Fry", "Bake" and "Reheat".',
    'Press "Add appliance" again, name it Rice cooker and press no mode.',
    'In "Anything else (optional)" type: one large nonstick pan, and press Enter. Then reload the page and go back to the panel.',
  ],
  expected: [
    'Step 1: the panel reads "The assistant uses this when you ask how to cook something, so you need not say it each time. What you type in the chat wins. It is sent to the assistant with every question you ask it."',
    'Step 2: each of the three mode buttons shows as on; the other seven (Air Roast, Air Broil, Broil, Toast, Dehydrate, Pressure cook, Slow cook) show as off.',
    'Step 4: both appliances are listed, Air fryer oven with the same three modes on, Rice cooker with none, and "Anything else (optional)" still reads "one large nonstick pan".',
  ],
};

export default scenario;
