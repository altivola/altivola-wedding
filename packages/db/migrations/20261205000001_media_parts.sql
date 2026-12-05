-- migrate:up
-- A long song is uploaded in parts so each request stays small for the free Worker.
-- Part 0 keeps the old key m/<id>; part n is m/<id>.p<n>. A file is served once every part arrived.
alter table invitation_media
  add column parts int not null default 1 check (parts between 1 and 8),
  add column part_size int,
  add column ready boolean not null default true;

-- migrate:down
alter table invitation_media drop column ready, drop column part_size, drop column parts;
