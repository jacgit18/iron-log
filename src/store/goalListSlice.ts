import { ymd } from '../shared/dates.js';
import { validDate } from '../shared/validate.js';
import { atGoalCap, goalTitle, GOAL_MAX, GOAL_NOTE_MAX, linkedExercise } from '../lib/todoGoals.js';
import type { TodoGoal } from '../types.ts';
import type { Flag, GoalListSlice, StoreGet, StoreSet } from './types.ts';

const uid = () => 'G' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const SCOPE = 'todogoal';
const quote = (t: string) => `“${t.length > 40 ? t.slice(0, 39) + '…' : t}”`;

// To-do goals live in `cfg.goalList` (ADR 160): saved and synced as part of the config document, so every change goes through mutateCfg.
export const goalListSlice = (_set: StoreSet, get: StoreGet, flag: Flag): GoalListSlice => {
  const list = () => get().cfg.goalList || [];
  const write = (next: TodoGoal[]) => get().mutateCfg(c => { if (next.length) c.goalList = next; else delete c.goalList; });
  return {
    addTodoGoal(title) {
      if (get().blocked()) return 'Still loading. Try again in a moment.';
      const t = goalTitle(title); if (!t) return 'Type a title for the goal.';
      if (atGoalCap(list())) return `You have ${GOAL_MAX} goals, the most the list holds. Delete or finish one first.`;
      write([{ id: uid(), t }, ...list()]);
      return null;
    },
    toggleTodoGoal(id) {
      if (get().blocked()) return;
      const g = list().find(x => x.id === id); if (!g) return;
      if (g.done) { write(list().map(x => (x.id === id ? { id: x.id, t: x.t, ...(x.note ? { note: x.note } : {}), ...(x.by ? { by: x.by } : {}), ...(x.ex ? { ex: x.ex } : {}) } : x))); return; }
      const on = ymd(new Date());
      if (!write(list().map(x => (x.id === id ? { ...x, done: on } : x)))) return;
      get().noteRemoved(SCOPE, `${quote(g.t)} to Done`, () => { const cur = list().find(x => x.id === id); if (!cur?.done) return false; return write(list().map(x => (x.id === id ? { id: x.id, t: x.t, ...(x.note ? { note: x.note } : {}), ...(x.by ? { by: x.by } : {}), ...(x.ex ? { ex: x.ex } : {}) } : x))); }, { verb: 'Ticked', undone: 'Reopened' });
    },
    saveTodoGoal(d) {
      if (get().blocked()) return 'Still loading. Try again in a moment.';
      const t = goalTitle(d.t); if (!t) return 'Type a title for the goal.';
      const cur = list().find(x => x.id === d.id); if (!cur) return 'That goal is gone.';
      const by = d.by.trim(); if (by && !validDate(by)) return 'Pick a valid target date.';
      const note = d.note.trim();
      if (note.length > GOAL_NOTE_MAX) return `Keep the note to ${GOAL_NOTE_MAX} characters.`;
      const next: TodoGoal = { id: cur.id, t, ...(note ? { note } : {}), ...(by ? { by } : {}), ...(d.ex ? { ex: d.ex } : {}), ...(cur.done ? { done: cur.done } : {}) };
      write(list().map(x => (x.id === d.id ? next : x)));
      flag('Goal saved'); get().closeModal();
      return null;
    },
    deleteTodoGoal(id) {
      if (get().blocked()) return;
      const all = list(); const i = all.findIndex(x => x.id === id); if (i < 0) return;
      const g = all[i];
      if (!write(all.filter(x => x.id !== id))) return;
      get().noteRemoved(SCOPE, `the goal ${quote(g.t)}`, () => {
        if (list().some(x => x.id === id) || atGoalCap(list())) return false;
        const now = list(); const at = Math.min(i, now.length);
        return write([...now.slice(0, at), g, ...now.slice(at)]);
      });
    },
    addTodoGoalToIdeas(id) {
      const g = list().find(x => x.id === id); if (!g) return false;
      const ex = linkedExercise(get().cfg, g); if (!ex) return false;
      if (!get().addIdeaToTry(ex)) return false;
      const entry = get().experiments.find(x => x.ex === ex);
      get().noteRemoved(SCOPE, `${quote(g.t)} to Ideas to try`, () => {
        if (!entry || !get().experiments.some(x => x.id === entry.id)) return false;
        get().setExperiments(get().experiments.filter(x => x.id !== entry.id));
      }, { verb: 'Added', undone: 'Removed' });
      return true;
    },
  };
};
