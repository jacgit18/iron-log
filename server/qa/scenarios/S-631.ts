import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-631', feature: 'AI assistant', title: 'The greeting, the note under the chat and the privacy page (version 1.28) all say the assistant can draft a meal from your saved foods and sends no calories', persona: 'assistant-tester', brief: 'meal-assistant-draft',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Progress tab, press the round assistant button ("Open the assistant") and read the line under "What do you want to know about your training?" and the small note at the bottom of the conversation (visible with no fold).',
    'Open the Privacy Policy (the link in Settings under Usage, or the address /privacy.html), read the line under the title and find the section "The assistant (optional)".',
  ],
  expected: [
    'Step 1: the line reads "It reads your program, training log and exercise library when a question is about you, and answers general fitness and food questions too. It can also draft a new program, or a meal from the foods you saved, for you to check." The note says "To draft a meal it looks up the foods you saved that match your words and sends their names, units and usual amounts, never their calories; it logs nothing, you review the meal in Combine foods and tap Log yourself." It goes on to the week plan, then says it can write a recipe, or a recipe and its sauce, that it looks up the saved foods you mention, that the ingredient lines are sent to work out the numbers from USDA food data and that nothing is saved unless you tap Save to Recipes, and ends "It is not medical advice."',
    'Step 2: the line under the title reads "Last updated: 1 January 2027 · Version 1.28". The section says that when you ask the assistant to put a meal together, the server sends only the saved foods that match your words, each one\u2019s name, unit and usual amount, never its calories or other nutrition numbers; the meal is a list for you to review in Combine foods and is not logged or saved unless you tap Log there, and the app adds up the calories.',
  ],
};

export default scenario;
