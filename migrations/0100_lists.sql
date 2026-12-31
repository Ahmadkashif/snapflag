create table store (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  place text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index store_workspace on store (workspace_id, created_at);

create table item_list (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  store_id text not null references store(id) on delete cascade,
  file_id text references file(id) on delete set null,
  name text not null,
  format text not null,
  encoding text not null,
  columns text not null default '{}',
  yes_word text not null default 'Y',
  no_word text not null default 'N',
  style text not null default 'full',
  status text not null default 'mapping' check (status in ('mapping', 'checked', 'approved')),
  item_count integer not null default 0,
  locked_why text,
  round integer not null default 0,
  approved_by text,
  approved_at text,
  loaded_by text,
  loaded_at text,
  created_by text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index item_list_store on item_list (workspace_id, store_id, created_at);

create table item (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  list_id text not null references item_list(id) on delete cascade,
  row integer not null,
  key text not null,
  barcode text not null,
  code text,
  name text not null,
  department text not null,
  flag_raw text not null,
  flag integer,
  sold real,
  answer text not null,
  bucket text not null,
  limit_name text,
  grp text,
  verdict text not null,
  fresh integer not null default 0,
  skip integer not null default 0,
  locked integer not null default 0
);
create unique index item_row on item (list_id, row);
create index item_bucket on item (list_id, bucket, row);
create index item_key on item (workspace_id, key);

-- What the shop told us, kept for the next list. One for each product and state.
create table remembered (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  place text not null,
  key text not null,
  name text not null,
  kind text,
  facts text not null default '{}',
  allowed integer,
  user_name text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (workspace_id, place, key)
);

-- The approved changes, with the official words as they stood that day. Rows are added, never changed.
create table change (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  list_id text not null references item_list(id) on delete cascade,
  round integer not null,
  row integer not null,
  barcode text not null,
  name text not null,
  before text not null,
  after text not null,
  why text not null,
  words text not null,
  title text not null,
  url text not null,
  read_on text not null,
  decided_by text not null,
  approved_by text not null,
  approved_at text not null
);
create index change_list on change (workspace_id, list_id, round, row);
