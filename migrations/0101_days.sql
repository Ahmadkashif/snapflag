-- The days a list was approved and loaded, in the shop's own time zone. They are saved, so a new time zone can't move them.
alter table item_list add column approved_on text;
alter table item_list add column loaded_on text;
-- Until now people were shown the days in UTC.
update item_list set approved_on = substr(approved_at, 1, 10) where approved_at is not null;
update item_list set loaded_on = substr(loaded_at, 1, 10) where loaded_at is not null;
