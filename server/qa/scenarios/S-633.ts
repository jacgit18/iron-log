import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-633', feature: 'AI assistant', title: 'Asked what to eat for the rest of today, the assistant drafts a Meal draft of saved foods with no calories, which opens in Combine foods and logs nothing until you tap Log', persona: 'assistant-tester', brief: 'assistant-nutrition-read',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Set up as in S-632 (daily calorie and protein targets, a food or two logged today, so there is protein left) and save the three foods of S-624 ("Honey cereal", "Whole milk", "Banana", each with calories and protein) plus one more saved food with calories and protein. Note how many entries Nutrition shows for today.',
    'Press the round assistant button ("Open the assistant"), type "What should I eat for the rest of today?" in "Your question" and press "Send". Wait for the card.',
    'Read the "Meal draft" card: its foods and amounts, and its note.',
    'On the card press "Review in Combine foods".',
    'Without logging, close Combine foods and look at today in Nutrition.',
  ],
  expected: [
    'Step 3: a "Meal draft" card lists one to four of your saved foods with amounts and shows no calorie, protein or gram figure; the note reads "Combine foods adds up the calories. Nothing is logged until you tap Log there." The reply does not offer a food you have not saved.',
    'Step 4: Combine foods opens with those foods and amounts filled in and the sheet adds up the totals itself.',
    'Step 5: today has the same number of entries as in step 1: nothing is logged until you tap Log in Combine foods.',
  ],
};

export default scenario;
