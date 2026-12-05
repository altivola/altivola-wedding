-- migrate:up
-- Free accounts share a small pool of guest photos across all their weddings.
-- Album Plus is a one-time purchase per wedding that gives that wedding its own, bigger album.
-- A couple asks for it in the Studio (status requested); it counts once payment is confirmed (status paid).
create table album_upgrades (
  invitation_id uuid primary key references invitations (id) on delete cascade,
  status text not null default 'requested' check (status in ('requested', 'paid')),
  photos int not null check (photos > 0),
  price int not null check (price >= 0),
  requested_by text references "user" (id) on delete set null,
  requested_at timestamptz not null default now(),
  paid_at timestamptz
);

-- migrate:down
drop table album_upgrades;
