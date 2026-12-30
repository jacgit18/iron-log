import type { DayDraft, Program, ProgramDraft, SlotDraft } from '../types.ts';

// Pure program normalisation shared by the browser (`src/lib/data.ts`) and the server (ADR 015): the day count, the
// seventh-day padding and the built-in sled card. Moved unchanged out of data.ts.
export const DAY_COUNT = 7;
// Programs saved before Day 7 existed have 6 days; they get an empty seventh.
export const hasValidDays = (p: unknown): p is { days: unknown[] } => !!p && Array.isArray((p as { days?: unknown }).days) && (p as { days: unknown[] }).days.length >= 6 && (p as { days: unknown[] }).days.length <= DAY_COUNT;
// Day 5 and 6 once shipped with these subtitles; saved copies of the program still carry them.
const OLD_SUBS = new Set(['Upper body + rotational power', 'Lower body + reactive power']);
// The sled push used to be a warm-up checkbox. It is now an optional Explosive card (1 × 3), first on every day that
// has exercises. Added once per program (`sledAdded`), so deleting it later sticks; `sledTop` marks that it has been
// moved to the top once. Cards that already have ids keep them, so nothing else on the day changes identity.
const isSled = (sl: SlotDraft | null | undefined) => !!sl && Array.isArray(sl.items) && sl.items.some(it => it.ex === 'sled' || it.ex === 'sledlat');
const sledCard = (key: string, di: number): SlotDraft => ({ id: `${key}-sled${di + 1}`, sec: 'Optional', note: 'Optional', items: [{ ex: key === 'B' ? 'sled' : 'sledlat', ph: 'exp', w: null, rx: '1 × 3' }] });
function withSled(prog: ProgramDraft, days: DayDraft[]): DayDraft[] {
  const key = prog.key || 'N';
  const hasSled = days.some(d => d && Array.isArray(d.slots) && d.slots.some(isSled));
  const add = !prog.sledAdded && !hasSled;
  if (prog.sledTop && !add) return days;
  const taken = new Set();
  days.forEach((d, di) => (d && d.slots || []).forEach((sl, si) => { if (!isSled(sl)) taken.add(sl.id || `${key}-d${di + 1}s${si + 1}`); }));
  return days.map((d, di) => {
    if (!d || !Array.isArray(d.slots) || !d.slots.length) return d;
    const slots = d.slots.map((sl, si) => (sl.id ? sl : { ...sl, id: `${key}-d${di + 1}s${si + 1}` }));
    const sled = slots.filter(isSled).map(sl => {
      let id = sl.id; if (taken.has(id)) id = `${key}-sled${di + 1}`;
      while (taken.has(id)) id += '_';
      taken.add(id); return id === sl.id ? sl : { ...sl, id };
    });
    if (add) sled.push(sledCard(key, di));
    return { ...d, slots: [...sled, ...slots.filter(sl => !isSled(sl))] };
  });
}
// Every slot of the result has an id (withSled gives each non-empty day's slots theirs), so it is a full Program.
export function withAllDays(prog: ProgramDraft): Program {
  let days: DayDraft[] = prog.days.map(d => (d && d.sub && OLD_SUBS.has(d.sub) ? (({ sub, ...rest }) => rest)(d) : d)); // eslint-disable-line no-unused-vars
  days = withSled(prog, days);
  while (days.length < DAY_COUNT) days.push({ title: `Day ${days.length + 1}`, slots: [] });
  return { ...prog, days, sledAdded: true, sledTop: true } as Program;
}
