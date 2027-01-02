import { foodEditable, pastSummary, shortDay, type DayView } from '../../lib/nutritionBoard.js';
import type { Resolved } from '../../lib/dietPlan.js';
import type { PlanSlot } from '../../types.ts';
import DayMeters from './DayMeters.js';
import DrinksSection from './DrinksSection.js';
import HydrationSection from './HydrationSection.js';
import MealSections from './MealSections.js';
import type { Say } from '../../lib/eatenStep.js';
import NotInMeal from './EatenRows.js';
import SupplementsSection from './SupplementsSection.js';

// One day of the board: its name (tap to pick it as the day the toolbar adds to), meters, its meals with the food eaten in them, a "Not in a meal" group for food with no meal, Supplements and Hydration.
// Last week has no meals (the plan holds no past days): its food is one "Not in a meal" group; food can be added to it (brief nutrition-any-day-add), so its rows open the row sheet to edit or delete like today's.
// With seven columns a past day is folded to its name, one summary line and "Open day" (brief quiet-past-days); `fold` is given only then. Narrower boards, today and days ahead never fold.
export default function DayColumn({ v, today, selected, fold, onPick, onLog, onMsg, onAdd }: { v: DayView; today: string; selected: boolean; fold?: { open: boolean; toggle: () => void }; onPick: () => void; onLog: (r: Resolved, index: number) => void; onMsg: Say; onAdd: (meal: PlanSlot) => void }) {
  const editable = foodEditable(v.day, today);
  const folded = !!fold && !fold.open;
  return (
    <div className={`wb-col nb-col${v.day === today ? ' today' : ''}${v.kind === 'past' ? ' past' : ''}${selected ? ' sel' : ''}`} data-day={v.day}>
      <div className="wb-colhd">
        <button type="button" className="nb-dayname" aria-pressed={selected} aria-label={`${shortDay(v.day)}${v.day === today ? ' · today' : ''}, add food here`} onClick={onPick}><b>{shortDay(v.day)}{v.day === today ? ' · today' : ''}</b></button>
      </div>
      {/* The summary line stays when the day is open, and the button is one element above the day's content, so it keeps focus and does not move. */}
      {fold && <p className="nb-pastsum">{pastSummary(v)}</p>}
      {fold && <button type="button" className="btn sm nb-openday" aria-expanded={!folded} aria-label={`${folded ? 'Open' : 'Close'} day, ${shortDay(v.day)}`} onClick={fold.toggle}>{folded ? 'Open day' : 'Close day'}</button>}
      {!folded && (
        <>
          <DayMeters v={v} />
          {v.kind !== 'past' && <MealSections view={v.plan} placed={v.placed.meals} today={today} editable={editable} onLog={onLog} onMsg={onMsg} onAdd={onAdd} />}
          {/* Drinks are planned things, and the plan holds no past days (prunePlan), so a past day has none to show; its drinks that were drunk are eaten rows in "Not in a meal". */}
          {v.kind !== 'past' && <DrinksSection view={v.plan} today={today} onLog={onLog} onMsg={onMsg} />}
          {v.kind !== 'future' && <NotInMeal day={v.day} entries={v.placed.none} onMsg={onMsg} always={v.kind === 'past'} />}
          {v.fatNote && <p className="wb-fatnote">{v.fatNote}</p>}
          <SupplementsSection day={v.day} today={today} folded={v.kind === 'past'} />
          <HydrationSection day={v.day} today={today} />
        </>
      )}
    </div>
  );
}
