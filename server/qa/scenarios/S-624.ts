import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-624', feature: 'AI assistant', title: 'Say a meal in one sentence: a Meal draft card lists your saved foods with no calories, and Review opens Combine foods filled in with nothing logged', persona: 'assistant-tester', brief: 'meal-assistant-draft',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model reads the sentence, so the wording of its replies varies. This account has no saved foods, so first save three foods with calories and protein, each counted in its own unit: "Honey cereal" (unit bowl), "Whole milk" (unit cup) and "Banana" (unit banana). (The empty Combine foods sheet has an "Add a food in Foods" link.) Then open the Progress tab and press the round assistant button ("Open the assistant").',
    'In the question box ("Your question") type "cereal with milk and 2 bananas for breakfast" and press "Send". Wait for the answer.',
    'Read the card under the answer.',
    'Press "Review in Combine foods".',
    'Read the sheet, change nothing and do not press Log. Press "Done", then open Daily, Nutrition and look at the Breakfast heading row.',
  ],
  expected: [
    'Step 2: while it works a line names what it is doing, then an answer of one short sentence appears that gives a count of foods; it gives no calorie, protein or gram figure.',
    'Step 3: a card headed "Meal draft" lists "Honey cereal", "Whole milk" and "Banana", each with an amount in its own unit (the banana reads "2 bananas"). The card shows no calories and no grams. It reads "Combine foods adds up the calories. Nothing is logged until you tap Log there." and has the buttons "Review in Combine foods" and "Discard".',
    'Step 4: Combine foods opens with the note "Drafted by the assistant. Check the amounts, then Log." The list "Foods in this meal" holds the same three foods at the same amounts, each with its own "kcal" figure, and the "Total" line adds those figures up (the app adds, the assistant never gave a number). The Log button reads "Log to Breakfast".',
    'Step 5: nothing was logged by opening the sheet or the card: the Breakfast row has no new entry.',
  ],
};

export default scenario;
