/* The Stretches day tabs on a phone (brief stretch-reference-list): the weekday with today marked, and no count, since the page has nothing to tick. Pure; Stretches.tsx draws it through WeekDayCard. */
import { DAY_NAMES } from '../shared/dates.js';
import { DAYS7 } from './stretches.js';
import type { DayTab } from './weekDayTabs.js';

/** Seven tabs, "0" (Sunday) to "6". `todayDay` is today's weekday only while the week shown is this week, otherwise null. The name starts with the visible text (WCAG 2.5.3). */
export function stretchTabs(todayDay: number | null): DayTab[] {
  return DAYS7.map(d => {
    const head = DAY_NAMES[d]!.slice(0, 3), isToday = d === todayDay;
    return { id: String(d), head, sub: '', label: `${head}: ${DAY_NAMES[d]}${isToday ? ', today' : ''}`, today: isToday };
  });
}

/** The week row's "This week" button shows only when another week is open. */
export const showThisWeek = (thisWeek: boolean) => !thisWeek;
