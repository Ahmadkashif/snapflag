-- The first time a list was approved. It stays when the list is reopened. From then on only an owner can delete the list.
alter table item_list add column kept_at text;
update item_list set kept_at = coalesce((select min(c.approved_at) from change c where c.list_id = item_list.id), approved_at);
create trigger item_list_kept after update of status on item_list when new.status = 'approved' and new.kept_at is null begin
  update item_list set kept_at = coalesce(new.approved_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.id;
end;
create trigger item_list_stays_kept before update of kept_at on item_list when old.kept_at is not null and new.kept_at is not old.kept_at begin
  select raise(abort, 'The mark of an approval is never changed');
end;

-- The finished file of each approval, as it was that day. Text is stored as UTF-8, and its own encoding is put back when someone downloads it.
create table approved_file (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  list_id text not null references item_list(id) on delete cascade,
  round integer not null,
  file_id text not null references file(id) on delete cascade,
  name text not null,
  encoding text not null,
  -- The day in the shop's own time zone then.
  approved_on text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (list_id, round)
);
create trigger approved_file_stays before update of list_id, round, file_id, name, encoding on approved_file begin
  select raise(abort, 'The file of an approval is never changed');
end;
