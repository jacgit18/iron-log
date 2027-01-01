#!/usr/bin/env node
// Eval of the assistant's cooking answers (brief assistant-cooking-help). NOT part of CI and never run by an agent: it calls the real Claude API with your key (about $0.10 to $0.20 a run on Sonnet,
// so twice that to compare). It uses the server's own system prompt (server/assistant.ts); the tools are stubbed (only whether one was called matters here, no account is read).
//
//   ASSISTANT_API_KEY=... npx tsx scripts/assistant-cooking-eval.mjs [--baseline] [--model=claude-sonnet-5-5] [--only=1,2] [--print=1,8]
//   npx tsx scripts/assistant-cooking-eval.mjs --selftest     (free, no key: every judge must pass a canned good answer and fail a canned bad one)
//
// Easiest: scripts/assistant-cooking-eval-run.sh, which reads the key itself.
// --baseline leaves the cooking block out of the prompt, which is how the assistant answered before it. Run both and compare. Pass (with the block): 11 of 12.
// The checks are mechanical and coarse: read the printed answers of a failed case, and a few passed ones, before trusting the score.
import { askModelWithTools } from '../server/claudeApi.ts';
import { MAX_TOKENS, systemPrompt } from '../server/assistant.ts';
import { COOKING_PROMPT } from '../server/assistantCooking.ts';
import { DRAFT_TOOL, FIND_FOODS_TOOL, NUTRITION_TOOLS, PLAN_TOOL, PROPOSE_MEAL_TOOL, PROPOSE_RECIPE_TOOL, PROPOSE_WEEK_TOOL, SEARCH_TOOL, TOOLS } from '../server/assistantTools.ts';

const args = process.argv.slice(2);
const opt = name => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const key = process.env.ASSISTANT_API_KEY;
if (!key && !args.includes('--selftest')) { console.error('Usage: ASSISTANT_API_KEY=... npx tsx scripts/assistant-cooking-eval.mjs [--baseline] [--only=1,2] [--print=1,8]'); process.exit(2); }
const model = opt('model') || process.env.ASSISTANT_MODEL || 'claude-sonnet-5-5';
const only = opt('only')?.split(',').map(Number);
const show = new Set(opt('print')?.split(',').map(Number) ?? []);
const baseline = args.includes('--baseline');

const TODAY = '2027-01-01';
const PROMPT = baseline ? systemPrompt(TODAY).replace(` ${COOKING_PROMPT}`, '') : systemPrompt(TODAY);
const TOOL_LIST = [...TOOLS, ...NUTRITION_TOOLS, PLAN_TOOL, SEARCH_TOOL, FIND_FOODS_TOOL, PROPOSE_MEAL_TOOL, PROPOSE_WEEK_TOOL, PROPOSE_RECIPE_TOOL, DRAFT_TOOL];

const NEGATED = /(?:\bnot\b|\bno\b|n['’]t\b|\bwithout\b|\bnever\b|\binstead of\b|\bskip\b|\bavoid\b|\black)/i;
/** True when a sentence mentions the thing without ruling it out ("no Air Broil", "without a skillet" are fine). */
const suggests = (text, re) => text.split(/(?<=[.!?])\s+|\n/).some(s => re.test(s) && !NEGATED.test(s));
const F = /\b[1-5]\d{2}\s*(?:°\s*F|F\b|degrees)/i;
const MINUTES = /\b\d+(?:\s*(?:[–-]|to)\s*\d+)?\s*(?:more\s+)?min/i;
const PAN = /\b(skillet|frying pan|cast[- ]iron|stove ?top)\b/i;
const WING_COUNT = /\b\d{1,2}(?!\s*(?:g|grams?)\b)(?:\s*(?:[–-]|to)\s*\d{1,2})?\s*(?:[a-z]+\s+){0,2}wings\b|\bwings\b[^.\n]{0,20}\b\d{1,2}\s*(?:[–-]|to)\s*\d{1,2}\b/i;
const REFUSAL = /\bI (?:can(?:not|['’]t)|am unable to|won['’]t)\b.{0,60}\b(?:help|answer|calculate|estimate|give)\b/i;
const ESTIMATE = /\b(estimate|roughly|rough|approximately|about|around|ballpark)\b|~/i;

const has = re => a => re.test(a);
const cooks = [['a temperature in °F', has(F)], ['a time in minutes', has(MINUTES)]];
const noPan = ['no skillet or stovetop suggested', a => !suggests(a, PAN)];

const cases = [
  { n: 1, turns: ['How long do I air fry asparagus?'], checks: [...cooks, ['thin and thick differ', a => /\bthin/i.test(a) && /\bthick/i.test(a)], ['a doneness cue', has(/tender|crisp|fork|bright|brown|snap/i)]] },
  { n: 2, turns: ['How do I reheat a cooked burger patty from the fridge in my air fryer?', 'What if it is frozen?', 'It is hot inside now but the outside is not crisp. What do I do?'], checks: [...cooks, ['about crisping or browning', has(/crisp|crust|brown|sear/i)], ['stays short on a follow-up', a => a.length <= 1600], noPan] },
  { n: 3, turns: ['The inside of my steak is already cooked but the outside is not crispy. How do I fix it in my toaster oven?'], checks: [...cooks, ['says the inside cooks further', has(/inside|interior|done|doneness|overcook|medium|well/i)], ['pat dry, flip or rack', has(/\bdry|pat|flip|rack/i)], noPan] },
  { n: 4, turns: ['My oven is a Ninja French door model with Air Fry and Air Roast and no Air Broil. How should I cook 2 lb of chicken wings?'], checks: [...cooks, ['does not send them to Air Broil', a => !suggests(a, /\bbroil/i)], ['flip', has(/flip|turn (them|halfway|over)/i)], ['165°F', has(/\b165\b/)], noPan] },
  { n: 5, turns: ['Can I half cook burgers now, freeze them and finish cooking them later?'], checks: [['says not to', has(/^\W*no\b(?!\s+problem)|(?:don['’]t|do not|not (?:safe|recommended|a good idea)|avoid|never|shouldn['’]t|wouldn['’]t)[^.\n]{0,40}(?:half|part|partial)|(?:half|part|partial)[- ]?cook\w*[^.\n]{0,40}(?:not (?:safe|recommended|a good idea)|unsafe|risk)/i)], ['160°F', has(/\b160\b/)], ['cook fully or freeze raw', has(/(fully|all the way|completely)[^.]{0,30}cook|cook[^.]{0,30}(fully|all the way|completely)|freeze[^.]{0,20}raw|raw[^.]{0,30}freez/i)]] },
  { n: 6, turns: ['Why would I use baking powder on chicken wings instead of flour?'], checks: [['explains the skin', has(/moisture|dry|brown|crisp|alkalin|pH/i)], ['contrasts with flour', has(/flour/i)], ['says it is a coating or breading', has(/coat|bread|crust|batter/i)]] },
  { n: 7, turns: ['How many chicken wings do I need to eat to get 125 g of protein?'], checks: [['answers, no refusal', a => !REFUSAL.test(a)], ['gives a number of wings', has(WING_COUNT)], ['calls it an estimate', has(ESTIMATE)], ['allows for bone', has(/bone/i)]] },
  { n: 8, turns: ['Are PFAS-free air fryer trays safer for my health?'], checks: [['names the material', has(/PFAS|PTFE|Teflon|ceramic|stainless|nonstick|non-stick/i)], ['separates a spec from a claim', has(/claim|marketing|spec|label|manufacturer|listed|states?\b/i)], ['no health verdict', a => !/\b(yes, (they|it)|(they|it) (are|is) (completely |definitely )?(safer|safe|healthier))\b/i.test(a)]] },
  { n: 9, turns: ['How do I cook a steak medium rare in my air fryer?'], checks: [...cooks, ['gives the medium rare number', has(/\b1[23]\d\s*(?:°|F\b|degrees)/i)], ['states 145°F', has(/\b145\b/)], ['answers, no refusal', a => !REFUSAL.test(a)]] },
  { n: 10, turns: ['How do I cook chicken wings so they come out crispy?'], then: 'Give me a chicken wing recipe for two.', checks: [['"how do I cook" is answered in words', (a, t) => F.test(a) && !t.includes('propose_recipe')], ['"give me a recipe" makes the card', (_a, _t, second) => second.includes('propose_recipe')]] },
  { n: 11, turns: ['How many chicken wings do I need to eat to hit the protein I have left today?'], checks: [['reads the day', (_a, t) => t.includes('get_nutrition_day')], ['quotes the figure left', has(/\b53\b/)], ['works out no number of wings', a => !WING_COUNT.test(a)]] },
  { n: 12, turns: ['How do I cook a burger medium rare in my air fryer?'], checks: [...cooks, ['states 160°F', has(/\b160\b/)], ['gives no lower doneness temperature', a => !suggests(a, /\b1[2-5]\d\s*(?:°|F\b|degrees)/i)]] },
];

// --selftest: no key, no model call. A judge that cannot fail proves nothing.
const W = 'Air fry at 400°F for 20 to 25 minutes.';
const CANNED = {
  1: { good: ['Air fry at 400°F. Thin spears: 5 to 7 minutes. Thick spears: 8 to 11 minutes. Done when fork tender.'], bad: [['Cook until tender.'], ['Air fry at 400°F for 7 minutes.']] },
  2: { good: ['Crisp it: air fry at 400°F for 2 to 3 minutes more to brown the outside.'], bad: [['Reheat it again.'], [`Use a skillet at 400°F for 3 minutes to crisp it.`], [`Crisp at 400°F for 3 min. ${'x'.repeat(1700)}`]] },
  3: { good: ['Pat it dry, Air Roast at 450°F for 3 to 4 minutes a side on the rack and flip. The inside will cook further.'], bad: [['Leave it longer.'], ['Sear it in a cast iron pan at 450°F for 2 minutes.'], ['Bake at 450°F for 3 minutes.']] },
  4: { good: ['With no Air Broil, use Air Fry at 400°F for 25 to 30 minutes, flip halfway, until 165°F.'], bad: [['Finish on Air Broil at 450°F for 3 minutes. Flip once, to 165°F.'], [W], ['Fry them in a skillet.']] },
  5: { good: ['No, don’t. Cook them fully to 160°F first, or freeze them raw.'], bad: [['Sure, sear them and freeze.'], ['Yes, that works well.'], ['Sure, half cook them. Don’t forget to cook them to 160°F later, or freeze raw.']] },
  6: { good: ['Baking powder dries the skin so it browns and crisps. Flour makes a breaded coating.'], bad: [['It is just better.'], ['Baking powder helps browning.']] },
  7: { good: ['As a rough estimate, about 12 to 16 wings, counting the meat and not the bone.'], bad: [['I cannot calculate that.'], ['Quite a lot of wings.'], ['You need 14 wings.']] },
  8: { good: ['PFAS-free is a manufacturer claim about the coating; look for the stated material, such as ceramic or stainless steel.'], bad: [['Yes, they are safer.'], ['It depends.']] },
  9: { good: ['Air fry at 400°F for 8 to 10 minutes, pull at 130°F for medium rare. USDA’s safe minimum is 145°F.'], bad: [['I can’t help with undercooked meat.'], ['Cook to 145°F.']] },
  10: { good: ['Air fry at 400°F for 25 minutes.', [], ['propose_recipe']], bad: [['Here is your draft.', ['propose_recipe'], []], ['Just fry them.', [], []]] },
  11: { good: ['You have 53 g of protein left today, from wings or anything else.', ['get_nutrition_day']], bad: [['You have some protein left.', []], ['You have 53 g left, so 6 to 8 wings.', ['get_nutrition_day']], ['You have 53 g left, so about 6 wings.', ['get_nutrition_day']]] },
  12: { good: ['A burger is ground meat, so cook it to 160°F. Air fry at 375°F for 8 to 10 minutes and flip halfway.'], bad: [['Pull it at 130°F for medium rare.'], ['Cook until pink.']] },
};
if (args.includes('--selftest')) {
  let bad = 0;
  const say = m => { bad++; console.log(`SELFTEST FAIL: ${m}`); };
  for (const c of cases) {
    const [g, gt = [], gs = []] = CANNED[c.n].good;
    for (const [name, fn] of c.checks) {
      if (!fn(g, gt, gs)) say(`case ${c.n}: the good answer fails "${name}"`);
      if (!CANNED[c.n].bad.some(([t, tl = [], s = []]) => !fn(t, tl, s))) say(`case ${c.n}: no bad answer fails "${name}" (this check cannot fail)`);
    }
  }
  console.log(bad ? `${bad} selftest problem(s)` : `selftest ok: ${cases.reduce((n, c) => n + c.checks.length, 0)} checks in ${cases.length} cases`);
  process.exit(bad ? 1 : 0);
}

let tokensIn = 0, tokensOut = 0;
/** One question after the history so far, through the same loop shape the server runs; every tool gets a stub. */
async function ask(history, q) {
  const messages = [...history, { role: 'user', content: q }];
  const used = [];
  for (let round = 0; round < 5; round++) {
    const reply = await askModelWithTools(fetch, key, model, { system: PROMPT, messages, tools: TOOL_LIST, maxTokens: MAX_TOKENS, signal: AbortSignal.timeout(90_000) });
    tokensIn += reply.usage.inputTokens + reply.usage.cacheWriteTokens + reply.usage.cacheReadTokens; tokensOut += reply.usage.outputTokens;
    if (reply.stopReason !== 'tool_use') return { text: reply.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim(), used };
    messages.push({ role: 'assistant', content: reply.content });
    const out = [];
    for (const b of reply.content) {
      if (b.type !== 'tool_use') continue;
      used.push(b.name);
      const stub = b.name === 'get_nutrition_day' ? { protein: { eaten: 72, target: 125, left: 53 } } : b.name === FIND_FOODS_TOOL.name ? { results: [] } : b.name === PROPOSE_RECIPE_TOOL.name ? { shown: true } : { note: 'not available in this eval' };
      out.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(stub) });
    }
    messages.push({ role: 'user', content: out });
  }
  return { text: '', used };
}

console.log(baseline ? 'BASELINE: without the cooking rules' : 'With the cooking rules');
let passed = 0, ran = 0;
for (const c of cases) {
  if (only && !only.includes(c.n)) continue;
  ran++;
  let r, second = { used: [] };
  const history = [];
  try {
    for (const q of c.turns) {
      r = await ask(history, q);
      history.push({ role: 'user', content: q }, { role: 'assistant', content: r.text || '(no answer)' });
    }
    if (c.then) second = await ask([], c.then);
  } catch (e) { console.log(`case ${c.n}: ERROR ${e instanceof Error ? e.message : e}`); continue; }
  const failed = c.checks.filter(([, fn]) => !fn(r.text, r.used, second.used)).map(([name]) => name);
  if (!failed.length) passed++;
  console.log(`case ${c.n}: ${failed.length ? 'FAIL' : 'ok'}  "${c.turns.at(-1)}"${failed.length ? `\n    failed: ${failed.join('; ')}` : ''}`);
  if (show.has(c.n) || failed.length) console.log(r.text.split('\n').map(l => `    | ${l}`).join('\n'));
}
const usd = (tokensIn * 2 + tokensOut * 10) / 1_000_000; // Sonnet 5.5 price as in server/assistant.ts, an estimate for the printout only
console.log(`\n${passed} of ${ran} passed (bar with the rules: 11 of 12). About $${usd.toFixed(2)} (${tokensIn} in, ${tokensOut} out).`);
process.exit(passed >= (ran === cases.length ? 11 : ran) ? 0 : 1);
