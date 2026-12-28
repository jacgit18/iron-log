-- migrate:up

-- Cardio logging (brief cardio-logging, PR 1, ADR 182): a log entry can have the phase `cardio`. The phase check on log_entries is widened by one value.
-- Expand only: no column, index, policy, grant or trigger changes. The time is hold_sec; distance, effort and heart rate live inside the existing `sets` jsonb,
-- so nothing else moves. The check was written inline on the column, so Postgres named it log_entries_phase_check.
alter table log_entries drop constraint log_entries_phase_check;
alter table log_entries add constraint log_entries_phase_check check (phase in ('strength', 'iso', 'hyp', 'exp', 'mob', 'cardio'));

-- migrate:down

-- Rollback: restores the old check. It fails while any row has phase = 'cardio' (the add constraint validates existing rows), which is the safe outcome: nothing
-- is deleted. To roll back after cardio was logged, first decide what happens to those rows (a manual update to a null phase keeps the minutes in hold_sec
-- but loses the cardio label, so export them first), then run the down. Revert the code first, or the server would insert a phase the check refuses.
alter table log_entries drop constraint log_entries_phase_check;
alter table log_entries add constraint log_entries_phase_check check (phase in ('strength', 'iso', 'hyp', 'exp', 'mob'));
