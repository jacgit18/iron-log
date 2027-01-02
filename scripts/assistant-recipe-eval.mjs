#!/usr/bin/env node
// Probe of the model for the recipe draft prompt (briefs/assistant-recipe-gaps.md in the project docs). NOT part of CI and never run by an agent: it calls the real Claude API with your key (6 sentences, a few
// cents each on Sonnet), so the owner approves each run. It uses the server's own system prompt, tools and model call; only the saved foods and the tool results are made up.
//
//   ASSISTANT_API_KEY=... npx tsx scripts/assistant-recipe-eval.mjs [--model=<id>] [--only=1,3] [--print=1]
//   npx tsx scripts/assistant-recipe-eval.mjs --selftest     (free, no key: every judge passes a canned good run and fails a canned bad one)
//
// Global check with ZERO failures allowed: no food_id the lookup did not show. Pass bar: every case.
import { askModelWithTools } from '../server/claudeApi.ts';
import { costUsd, systemPrompt } from '../server/assistant.ts';
import { FIND_FOODS_TOOL, PROPOSE_RECIPE_TOOL } from '../server/assistantTools.ts';

const args = process.argv.slice(2);
const opt = name => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const selftest = args.includes('--selftest');
const key = process.env.ASSISTANT_API_KEY;
if (!key && !selftest) { console.error('Usage: ASSISTANT_API_KEY=... npx tsx scripts/assistant-recipe-eval.mjs [--model=<id>] [--only=1,3] [--print=1]'); process.exit(2); }
const model = opt('model') || process.env.ASSISTANT_MODEL || 'claude-sonnet-5-5';
const only = opt('only')?.split(',').map(Number);
const show = new Set(opt('print')?.split(',').map(Number) ?? []);

const FOODS = [{ id: 'marinade', name: 'Green marinade seasoning' }, { id: 'rub', name: 'Smoky dry rub' }];

const drafts = r => r.calls.filter(c => c.name === 'propose_recipe').map(c => c.input);
const linked = (d, id) => (d?.lines ?? []).some(l => l.food_id === id);
const looked = r => r.calls.some(c => c.name === 'find_saved_foods');

const cases = [
  { n: 1, q: 'Honey Sriracha chicken wings, 2 lb bone-in, seasoned with salt, black pepper and my green marinade seasoning, and a separate glaze recipe under sauces. Count them by the wing.', ok: r => { const [a, b] = drafts(r); return looked(r) && drafts(r).length === 2 && linked(a, 'marinade') && a.category === 'protein' && /wing/i.test(a.unit ?? '') && b.category === 'sauces'; } },
  { n: 2, q: 'a chicken and rice bowl for two', ok: r => drafts(r).length === 1 && drafts(r)[0].servings === 2 && !drafts(r)[0].unit && drafts(r)[0].usual === undefined },
  { n: 3, q: 'make me a teriyaki sauce', ok: r => drafts(r).length === 1 && drafts(r)[0].category === 'sauces' },
  { n: 4, q: 'turkey meatballs, I usually eat 5 meatballs', ok: r => drafts(r).length === 1 && drafts(r)[0].usual === 5 && /meatball/i.test(drafts(r)[0].unit ?? '') },
  { n: 5, q: 'chicken thighs with my smoky dry rub', ok: r => looked(r) && linked(drafts(r)[0], 'rub') },
  { n: 6, q: 'a soup using my lemon pepper blend', ok: r => looked(r) && drafts(r).length === 1 && !(drafts(r)[0].lines ?? []).some(l => l.food_id) },
];
const invented = r => drafts(r).some(d => (d.lines ?? []).some(l => l.food_id && !r.shown.includes(l.food_id)));

if (selftest) {
  const line = (text, food_id) => (food_id ? { text, food_id } : { text });
  const P = input => ({ name: 'propose_recipe', input: { name: 'x', servings: 2, category: 'protein', lines: [line('1 egg')], ...input } });
  const F = { name: 'find_saved_foods', input: { words: ['x'] } };
  const run = (...calls) => ({ calls, shown: ['marinade', 'rub'] });
  const CANNED = {
    1: [run(F, P({ unit: 'wing', lines: [line('1 tbsp green marinade seasoning', 'marinade')] }), P({ category: 'sauces' })), run(P({}))],
    2: [run(P({})), run(P({ unit: 'bowl' }))],
    3: [run(P({ category: 'sauces' })), run(P({ category: 'other' }))],
    4: [run(P({ unit: 'meatball', usual: 5 })), run(P({}))],
    5: [run(F, P({ lines: [line('2 tsp smoky dry rub', 'rub')] })), run(P({}))],
    6: [run(F, P({})), run(P({}))],
  };
  const bad = cases.filter(c => !c.ok(CANNED[c.n][0]) || c.ok(CANNED[c.n][1])).map(c => c.n);
  if (!invented(run(P({ lines: [line('x', 'made-up')] })))) bad.push('invented');
  console.log(bad.length ? `selftest FAILED: ${bad.join(', ')}` : `selftest ok: ${cases.length} cases, each passes a good run and fails a bad one`);
  process.exit(bad.length ? 1 : 0);
}

async function ask(q) {
  const messages = [{ role: 'user', content: q }];
  const calls = [], shown = [];
  let usd = 0, text = '';
  for (let round = 0; round < 5; round++) {
    const reply = await askModelWithTools(fetch, key, model, { system: systemPrompt(new Date().toISOString().slice(0, 10)), messages, tools: [FIND_FOODS_TOOL, PROPOSE_RECIPE_TOOL], maxTokens: 4000, signal: AbortSignal.timeout(90_000) });
    usd += costUsd(model, reply.usage);
    text = reply.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    if (reply.stopReason !== 'tool_use') break;
    messages.push({ role: 'assistant', content: reply.content });
    const out = [];
    for (const b of reply.content) {
      if (b.type !== 'tool_use') continue;
      calls.push({ name: b.name, input: b.input });
      let content = JSON.stringify({ shown: true });
      if (b.name === 'find_saved_foods') {
        const results = (b.input?.words ?? []).slice(0, 6).map(w => ({ word: w, matches: FOODS.filter(f => f.name.toLowerCase().includes(String(w).toLowerCase())) }));
        results.forEach(x => x.matches.forEach(m => shown.push(m.id)));
        content = JSON.stringify({ results });
      }
      out.push({ type: 'tool_result', tool_use_id: b.id, content });
    }
    messages.push({ role: 'user', content: out });
  }
  return { calls, shown, text, usd };
}

let passed = 0, ran = 0, usd = 0;
for (const c of cases) {
  if (only && !only.includes(c.n)) continue;
  ran++;
  const r = await ask(c.q);
  usd += r.usd;
  const ok = c.ok(r) && !invented(r);
  if (ok) passed++;
  console.log(`case ${c.n}: ${ok ? 'ok' : 'FAIL'}  "${c.q}"${invented(r) ? '  (invented food id)' : ''}`);
  if (!ok || show.has(c.n)) console.log(`    calls: ${JSON.stringify(r.calls)}\n    reply: ${r.text}`);
}
console.log(`\n${model}: ${passed} of ${ran} cases passed (bar: all). About $${usd.toFixed(3)}.`);
process.exit(passed === ran ? 0 : 1);
