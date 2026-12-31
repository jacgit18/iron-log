import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-638', feature: 'AI assistant', title: 'The week answer averages only over completed days with food, leaves today out, and says how many days that was', persona: 'assistant-tester', brief: 'assistant-nutrition-read', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. In Nutrition set daily calorie and protein targets, then log foods with calories and protein on exactly two COMPLETED days of this week (Sunday to Saturday, before today, so this needs today to be at least Tuesday), leave the other days empty, and log a small amount today. Write down each of the two completed days\u2019 calories and protein.',
    'Press the round assistant button ("Open the assistant"), type "What was my average protein this week, and on how many days did I reach my target?" in "Your question" and press "Send". Wait for the answer.',
  ],
  expected: [
    'Step 2: the average is the mean of your two completed logged days only (not divided by seven, and today\u2019s small amount is not in it; the answer may give today so far on its own), the answer says it is over the 2 days you logged, and the count of days at your protein target matches what you wrote down. The "Read" line shows "your week\u2019s nutrition".',
  ],
};

export default scenario;
