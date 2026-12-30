import { entryText } from '../../lib/dietLog.js';
import { combineSeed } from '../../lib/goesWithCombine.js';
import { suggestedPartners } from '../../lib/pairSuggestions.js';
import { useAppStore } from '../../store/useAppStore.js';
import type { Recipe } from '../../types.ts';

// After a food is logged (the portion sheet and the log control): what goes with it. A tap opens Combine foods with the logged food and its partner, so the two are one entry with parts that replaces the single one
// (briefs recipes-goes-with part 3 and goes-with-combine). Nothing is written until Log in that sheet.
export default function PairSuggestion({ recipe, entryId, servings }: { recipe: Recipe; entryId: string | undefined; servings: number }) {
  const recipes = useAppStore(s => s.recipes);
  const logged = useAppStore(s => (entryId ? s.diet.find(e => e.id === entryId) : undefined));
  if (!entryId || !logged) return null; // a plan, or the entry was undone or deleted: nothing to combine
  const offers = suggestedPartners(recipe, recipes).flatMap(p => { const seed = combineSeed(recipe, servings, p); return seed ? [{ p, seed }] : []; });
  if (!offers.length) return null;
  const open = (seed: ReturnType<typeof combineSeed>) => useAppStore.getState().openModal({ type: 'nbplate', day: logged.d, ...(logged.s ? { meal: logged.s } : {}), seed, replaceId: entryId, replaceName: logged.n });
  return (
    <div className="dt-pair" role="group" aria-label="Goes with it">
      <span className="note">Goes with it:</span>
      {offers.map(({ p, seed }) => (
        <button type="button" key={p.id} className="btn sm" aria-label={`+ ${p.n}, combine`} title={entryText({ kcal: p.kcal!, p: p.p!, c: p.c, f: p.f })} onClick={() => open(seed)}>+ {p.n}</button>
      ))}
    </div>
  );
}
