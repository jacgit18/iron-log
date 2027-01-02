/** Whether a count or price box saves what it holds. It saves a changed text. With `confirm` (the value is an estimate, ADR 216) typing the same text again saves
 *  too: that makes it a price the person stands behind. Looking at the box or pressing Enter in it without typing saves nothing. */
export const savesBox = (text: string, value: string, o: { confirm?: boolean; typed?: boolean } = {}): boolean => text !== value || (!!o.confirm && !!o.typed);
