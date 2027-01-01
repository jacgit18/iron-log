-- migrate:up

-- The assistant's chat history syncs (brief assistant-history-sync, ADR 210): one conversation is one list_items row (list 'assistant_chat',
-- data {id, at, title, turns}). No new table, grant or policy. Expand only: nothing existing changes, so the code can ship after this has run.
alter table list_items drop constraint list_items_list_check;
alter table list_items add constraint list_items_list_check
  check (list in ('stretch', 'stretch_experiment', 'experiment', 'supplement_item', 'grocery_item', 'grocery_store', 'grocery_group', 'recipe', 'diet_entry', 'assistant_chat'));

-- Deleting a chat must delete its words, not only hide them: the tombstone keeps the id, so other devices learn of the delete, and nothing else.
create function scrub_deleted_chat() returns trigger language plpgsql as $$
begin
  new.data := jsonb_build_object('id', new.client_id);
  return new;
end
$$;
create trigger list_items_scrub_chat
  before insert or update on list_items
  for each row when (new.list = 'assistant_chat' and new.deleted_at is not null) execute function scrub_deleted_chat();

-- And no old copies of a chat: row_history would keep up to 50 versions of each conversation, past its deletion. Every other list keeps them.
drop trigger list_items_row_history on list_items;
create trigger list_items_row_history
  before update on list_items
  for each row when (old.list <> 'assistant_chat') execute function record_row_history();

-- migrate:down

-- Rollback removes the synced chats (they are lost) with the check that allows them. Revert the app first.
delete from row_history where table_name = 'list_items' and data ->> 'list' = 'assistant_chat';
delete from list_items where list = 'assistant_chat';
drop trigger list_items_scrub_chat on list_items;
drop function scrub_deleted_chat();
drop trigger list_items_row_history on list_items;
create trigger list_items_row_history
  before update on list_items
  for each row execute function record_row_history();
alter table list_items drop constraint list_items_list_check;
alter table list_items add constraint list_items_list_check
  check (list in ('stretch', 'stretch_experiment', 'experiment', 'supplement_item', 'grocery_item', 'grocery_store', 'grocery_group', 'recipe', 'diet_entry'));
