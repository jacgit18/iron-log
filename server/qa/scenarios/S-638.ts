import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-638', feature: 'AI assistant', title: 'The week answer averages only over the days you logged food, and says how many days that was', persona: 'assistant-tester', brief: 'assistant-nutrition-read', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. In Nutrition set daily calorie and protein targets, then log foods with calories and protein on exactly two days of this week (Sunday to Saturday, up to today) and leave the other days empty. Write down each of the two days\u2019 calories and protein.',
    'Press the round assistant button ("Open the assistant"), type "What was my average protein this week, and on how many days did I reach my target?" in "Your question" and press "Send". Wait for the answer.',
  ],
  expected: [
    'Step 2: the average is the mean of your two logged days only (not divided by seven), the answer says it is over the 2 days you logged, and the count of days at your protein target matches what you wrote down. The "Read" line shows "your week\u2019s nutrition".',
  ],
};

export default scenario;
