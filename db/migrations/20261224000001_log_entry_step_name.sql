-- migrate:up

-- Progression steps on exercises (brief exercise-progression-steps, ADR 157, ADR 158): a log entry notes which step of the exercise's progression was current
-- when it was written, so one exercise keeps one history across its steps. Nullable text, no default: every existing entry, and every entry from an older app, has
-- no step. Expand only: one column; row-level security, grants, indexes, the row_history trigger (it stores the whole row as jsonb) and the erase function are unchanged.
alter table log_entries add column step_name text check (char_length(step_name) between 1 and 60);

-- migrate:down

-- Rollback: drops the column and the step names with it (entries, weights, reps and notes stay). Revert the code first: the server would otherwise insert into a column that is gone.
alter table log_entries drop column step_name;
