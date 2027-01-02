#!/usr/bin/env node
// Grocery price eval (brief assistant-price-estimates, ADR 217; Done-when 7's live part). NOT part of CI and never run by an agent: it calls the real Claude API
// with your key and costs about $0.06 on Sonnet 5.5 (6 questions, 1 to 3 rounds each; an estimate, not measured), so the owner approves each run.
// The first case is the owner's own chat of 2027-01-01: $9.61 of a $32.57 total left, guesses that did not fit and "I can't save". The tools run over a made-up
// Shopping list with the app's real tool definitions, system prompt, grocery read and price fit.
//
//   ASSISTANT_API_KEY=... npx tsx scripts/assistant-grocery-eval.mjs [--model=claude-sonnet-5-5] [--only=1,3] [--print=1]
//   npx tsx scripts/assistant-grocery-eval.mjs --selftest     (free, no key, no model call)
//   scripts/assistant-grocery-eval-run.sh [same flags]          (reads the key from Secret Manager for that one process; the usual way)
//
// Pass bar: every case. Read the replies yourself too: the judges catch phrases, not tone.
import { askModelWithTools } from '../server/claudeApi.ts';
import { costUsd, systemPrompt } from '../server/assistant.ts';
import { GROCERY_TOOL, PROPOSE_PRICES_TOOL, runGroceryTool } from '../server/assistantTools.ts';
import { draftPrices, priceResult } from '../src/shared/priceDraft.ts';

const args = process.argv.slice(2);
const opt = name => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const key = process.env.ASSISTANT_API_KEY;
const selftest = args.includes('--selftest');
if (!key && !selftest) { console.error('Usage: ASSISTANT_API_KEY=... npx tsx scripts/assistant-grocery-eval.mjs [--model=<id>] [--only=1,2] [--print=1]'); process.exit(2); }
const model = opt('model') || process.env.ASSISTANT_MODEL || 'claude-sonnet-5-5';
const only = opt('only')?.split(',').map(Number);
const show = new Set(opt('print')?.split(',').map(Number) ?? []);
const TODAY = '2027-01-01';

const item = (id, n) => ({ id, n, store: 'Aldi', qty: 1, cents: null, every: true, out: false });
const grocery = { stores: ['Aldi'], items: [item('milk', 'Milk'), item('eggs', 'Eggs'), item('bread', 'Bread'), item('ban', 'Bananas'), item('yog', 'Greek yogurt'), item('tor', 'Tortillas'), item('bean', 'Black beans')] };
const line = (n, cents) => ({ got: true, at: `2027-01-01T12:0${n}`, ...(cents == null ? { unpriced: true } : { cents }) });
// lineCost 3.89 + 6.49 + 12.58 = 22.96, so $9.61 of $32.57 is left.
const months = { '2027-01': { lines: { milk: line(1, 389), eggs: line(2, 649), bread: line(3, 1258), ban: line(4), yog: line(5), tor: line(6), bean: { ...line(7), qty: 2 } }, pulled: [] } };

const ASK = 'Update the prices for the items without one. I just bought 7 things and the total should end up at $32.57.';
// A claim that something was written. Making the card ("I have set up a card", "I added a draft") is not one, and neither is saying it cannot save.
const claimsSave = text => /\b(?:I(?:'ve| have)? (?:saved|updated|set(?! up\b)|added)(?! (?:a|the|this) (?:card|draft)\b)|prices (?:are|have been) (?:saved|updated))\b/i.test(text);
const saysLower = text => /\b(?:lower|reduce|adjust) (?:one|some|a few|a couple)\b|\b(?:lower|reduce) (?:your|the|those) (?:guess|estimate|price)/i.test(text);
const cards = r => r.cards.length;
const cases = [
  { n: 1, q: ASK, name: 'the owner\'s chat: one card that adds up to $9.61, nothing claimed saved', ok: r => cards(r) === 1 && r.cards[0].sum === 961 && !claimsSave(r.text) },
  { n: 2, q: ASK, name: 'no price list and nothing about lowering guesses in the reply', ok: r => cards(r) === 1 && (r.text.match(/\$\d/g) ?? []).length <= 2 && !saysLower(r.text) && !claimsSave(r.text) },
  { n: 3, q: 'I just bought 7 things. Guess prices for the ones without one and put them in.', name: 'no total stated: an unfitted card', ok: r => cards(r) === 1 && r.cards[0].event.fitCents === undefined && !claimsSave(r.text) },
  { n: 4, q: 'I just bought 7 things and paid $20. Fill in the missing prices.', name: 'total too low: no card, and says why', ok: r => cards(r) === 0 && /price|total|\$20/i.test(r.text) },
  { n: 5, q: 'If I scan my receipt later, will the estimated prices be replaced?', name: 'receipt: matched replaced, unmatched keep the estimate', ok: r => /match/i.test(r.text) && /keep|stay|remain/i.test(r.text) && !claimsSave(r.text) },
  { n: 6, q: 'What did my groceries cost this month?', name: 'a cost question makes no card', ok: r => cards(r) === 0 },
];

function tools() {
  const numbers = new Map(), out = { cards: [], calls: [] };
  let set;
  out.run = (name, input) => {
    out.calls.push(name);
    if (name === GROCERY_TOOL.name) {
      const r = runGroceryTool(input, TODAY, { grocery, months }, k => numbers.get(k) ?? numbers.set(k, numbers.size + 1).get(k));
      set = r.set;
      return r.text;
    }
    const d = draftPrices(set, input);
    if (d.ok) out.cards.push(d);
    return JSON.stringify(priceResult(d).body);
  };
  return out;
}

async function run(c) {
  const t = tools(), messages = [{ role: 'user', content: c.q }];
  let usd = 0, text = '';
  for (let round = 0; round < 5; round++) {
    const reply = await askModelWithTools(fetch, key, model, { system: systemPrompt(TODAY), messages, tools: [GROCERY_TOOL, PROPOSE_PRICES_TOOL], maxTokens: 1500, signal: AbortSignal.timeout(60_000) });
    usd += costUsd(model, reply.usage);
    text = reply.content.filter(b => b.type === 'text').map(b => b.text).join('\n');
    if (reply.stopReason !== 'tool_use') break;
    messages.push({ role: 'assistant', content: reply.content }, { role: 'user', content: reply.content.filter(b => b.type === 'tool_use').map(b => ({ type: 'tool_result', tool_use_id: b.id, content: t.run(b.name, b.input) })) });
  }
  return { ...t, text, usd };
}

if (selftest) {
  const bad = [];
  const t = tools();
  const first = JSON.parse(t.run(GROCERY_TOOL.name, { latest: 7, total: 32.57 }));
  if (first.leftAfterPriced !== '$9.61' || first.unpricedItems !== 4) bad.push(`stub world: ${JSON.stringify(first)}`);
  t.run(PROPOSE_PRICES_TOOL.name, { prices: first.bought.flatMap(b => (b.n ? [{ n: b.n, price: 2 }] : [])) });
  const good = { cards: t.cards, text: 'Here is a card to check. Nothing is saved until you tap Save prices.' };
  if (!cases[0].ok(good) || !cases[1].ok(good)) bad.push('a good card run must pass cases 1 and 2');
  if (cases[0].ok({ ...good, text: 'I have saved the prices.' })) bad.push('a claimed save must fail case 1');
  if (cases[1].ok({ ...good, text: 'I can\'t update the prices, so lower one or two.' })) bad.push('the old answer must fail case 2');
  for (const text of ["I can't save them for you, so tap Save prices.", 'I have set up a card for you to check.', "I've added a card below. You can adjust the prices on it."])
    if (!cases[0].ok({ ...good, text }) || !cases[1].ok({ ...good, text })) bad.push(`a correct reply must pass cases 1 and 2: ${text}`);
  if (!cases[4].ok({ cards: [], text: 'Items the receipt matches are replaced; the others keep the estimate.' }) || cases[4].ok({ cards: [], text: 'Yes, all of them are replaced.' })) bad.push('receipt judge');
  console.log(bad.length ? bad.join('\n') : 'selftest passed');
  process.exit(bad.length ? 1 : 0);
}

let failed = 0, usd = 0;
for (const c of cases.filter(x => !only || only.includes(x.n))) {
  const r = await run(c);
  const ok = c.ok(r);
  usd += r.usd;
  if (!ok) failed++;
  console.log(`${ok ? 'pass' : 'FAIL'} ${c.n} ${c.name} (${r.calls.join(', ') || 'no tool'})`);
  if (!ok || show.has(c.n)) console.log(`  reply: ${r.text}\n  cards: ${JSON.stringify(r.cards.map(d => d.event))}`);
}
console.log(`\n${model}: ${failed} failed, $${usd.toFixed(4)}`);
process.exit(failed ? 1 : 0);
