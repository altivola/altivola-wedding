-- migrate:up
-- Things the couple hands out to guests, like a boxed meal or a souvenir to take home.
create table invitation_handouts (
  id uuid primary key,
  invitation_id uuid not null references invitations (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  -- 'person': one for each person who came. 'guest': one for each invitation.
  per text not null check (per in ('person', 'guest')),
  -- An event id from the invitation. Null means guests of every event get it.
  event text,
  -- How many the couple prepared. Null means they did not say.
  stock int check (stock between 0 and 100000),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index invitation_handouts_idx on invitation_handouts (invitation_id, position);

-- One row each time the committee gives a guest some of a handout.
create table guest_handouts (
  id uuid primary key,
  invitation_id uuid not null references invitations (id) on delete cascade,
  guest_id uuid not null references invitation_guests (id) on delete cascade,
  handout_id uuid not null references invitation_handouts (id) on delete cascade,
  quantity int not null check (quantity between 1 and 100),
  created_at timestamptz not null default now()
);
create index guest_handouts_invitation_idx on guest_handouts (invitation_id, created_at desc);
create index guest_handouts_guest_idx on guest_handouts (guest_id, handout_id);

-- migrate:down
drop table guest_handouts;
drop table invitation_handouts;
