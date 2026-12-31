/** The views of the Program tab, as [address part, label, one-line description]. A desktop has room for three (Programs, Saved, Compare); a phone has Programs alone (ADR 199, brief program-header-tabs-in-card). */
export type ProgramTab = readonly [view: string, label: string, text: string];

const PROGRAMS: ProgramTab = ['program', 'Programs', 'Your weekly program, day by day'];
const SAVED: ProgramTab = ['saved', 'Saved', 'Programs you keep'];
const COMPARE: ProgramTab = ['compare', 'Compare', 'Two programs side by side'];

export const programTabs = (wide: boolean): readonly ProgramTab[] => (wide ? [PROGRAMS, SAVED, COMPARE] : [PROGRAMS]);

/** The tab row is drawn only when there is more than one view to choose between: a phone has one, so it shows no row. */
export const showTabRow = (tabs: readonly ProgramTab[]): boolean => tabs.length > 1;
