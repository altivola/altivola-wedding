-- migrate:up
-- Messages from the contact page: help requests, Album Plus payments, data removal and the rest.
-- Read them by hand; there is no inbox UI yet.
create table contact_messages (
  id uuid primary key default gen_random_uuid(),
  topic text not null check (topic in ('help', 'album-plus', 'delete-data', 'other')),
  name text,
  contact text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create index contact_messages_contact_idx on contact_messages (contact, created_at);

-- migrate:down
drop table contact_messages;
