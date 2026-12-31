/* The Muscle and Equipment filters of the exercise picker (brief picker-muscle-equipment-filters). Pure: one rule for your own
   exercises and catalog items, so the two never drift apart. Muscle is the primary tag only; an exercise with no muscle or no
   equipment is matched by neither filter. '' is All. */
import type { CatalogItem } from '../types.ts';
import type { MineOption } from './picker.js';

export interface PickerFilter { muscle: string; eq: string }
export const NO_FILTER: PickerFilter = { muscle: '', eq: '' };
export const filterOn = (f: PickerFilter | undefined): f is PickerFilter => !!f && (f.muscle !== '' || f.eq !== '');

const keep = (f: PickerFilter, eq: string | null | undefined, primary: readonly string[] | undefined) =>
  (!f.muscle || !!primary?.includes(f.muscle)) && (!f.eq || eq === f.eq);

export const keepMine = (list: MineOption[], f?: PickerFilter): MineOption[] => (filterOn(f) ? list.filter(m => keep(f, m.eq, m.primary)) : list);
export const keepCatalog = (list: CatalogItem[], f?: PickerFilter): CatalogItem[] => (filterOn(f) ? list.filter(c => keep(f, c.data.eq, c.data.muscles?.p)) : list);
