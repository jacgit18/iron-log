/** Whether a count or price box saves what it holds. It saves a changed text. With `confirm` (the value is an estimate, ADR 216) the person committing the
 *  same text saves too, by Enter or by leaving after typing in it: that makes it a price they stand behind. Only looking at the box saves nothing. */
export const savesBox = (text: string, value: string, o: { confirm?: boolean; typed?: boolean; enter?: boolean } = {}): boolean => text !== value || (!!o.confirm && (!!o.typed || !!o.enter));
