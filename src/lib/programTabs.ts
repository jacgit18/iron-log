/** The views of the Program tab, as [address part, label, one-line description]. A desktop has room for three (Programs, Saved, Compare); a phone has Programs alone (ADR 199, brief program-header-tabs-in-card). */
export type ProgramTab = readonly [view: string, label: string, text: string];

const PROGRAMS: ProgramTab = ['program', 'Programs', 'Your weekly program, day by day'];
const SAVED: ProgramTab = ['saved', 'Saved', 'Programs you keep'];
const COMPARE: ProgramTab = ['compare', 'Compare', 'Two programs side by side'];

export const programTabs = (wide: boolean): readonly ProgramTab[] => (wide ? [PROGRAMS, SAVED, COMPARE] : [PROGRAMS]);

/** The tab row is drawn only when there is more than one view to choose between: a phone has one, so it shows no row. */
export const showTabRow = (tabs: readonly ProgramTab[]): boolean => tabs.length > 1;

/** On a phone with no tab row the top band would hold only the Tips and + New program buttons, so they move into the "You are editing" row and the band is not drawn. A wide screen, or a phone that shows a tab row, keeps them in the top band. */
export const tipsInIdentityRow = (wide: boolean, tabRow: boolean): boolean => !wide && !tabRow;

/** The top band (tab row, Tips, + New program) is drawn exactly when Tips and + New program are not in the identity row, so the two can never drift apart. */
export const showTopBand = (wide: boolean, tabRow: boolean): boolean => !tipsInIdentityRow(wide, tabRow);
