import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-453', feature: 'program-stretches', title: 'A Pick days stretch shows only on its weekday in Program; Occasional stretches show on every day', persona: 'recipe-collector', brief: 'stretches-in-program-tab', edge: true,
  steps: [
    'On a desktop-width window open the Program tab, Day 1 (Sunday). Tap + Add stretch under Post-workout and type the name Monday Only.',
    'In How often choose Pick days, tap Mon in the Days row and tap Save.',
    'Look at the Stretches section on Day 1, then tap Day 2 and look again, then tap Day 3.',
    'On Day 1 look for the Occasional stretches in Pre-workout and Post-workout (Lunge Reach and Frog Stretch), then tap Day 4 and look again.',
  ],
  expected: [
    'The How often field offers Every day, Occasional and Pick days, and a Days row with Sun to Sat buttons appears once Pick days is chosen.',
    'Monday Only is not listed on Sunday (Day 1).',
    'Monday Only is listed under Post-workout on Monday (Day 2), with Mon as its how-often text. It is not listed on Tuesday (Day 3).',
    'Lunge Reach (Pre-workout) and Frog Stretch (Post-workout) show with an Occasional pill on Day 1 and again on Day 4.',
  ],
};

export default scenario;
