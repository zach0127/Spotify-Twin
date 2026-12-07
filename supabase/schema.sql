-- Find Your Spotify Twin: database tables.
-- Paste this whole file into Supabase → SQL Editor → New query → Run.

create extension if not exists pgcrypto;

create table if not exists people (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  token         text not null unique,          -- secret for the personal status link
  email         text not null unique,
  name          text,
  instagram     text,
  consent       boolean not null default false,
  unsubscribed  boolean not null default false,

  -- About You (the person themselves)
  self_star_sign   text not null,
  self_city        text not null,
  self_city_key    text not null,               -- lowercased, accents removed, for exact matching
  self_country     text not null,
  self_age         int  not null,
  self_joined      text,                        -- 'YYYY-MM', optional

  -- What their Wrapped twin slides say about their twin
  twin_star_sign   text not null,
  twin_city        text not null,
  twin_city_key    text not null,
  twin_country     text not null,
  twin_age         int  not null,
  twin_joined      text,                        -- 'YYYY-MM'
  twin_listens     text,
  twin_genre       text,
  twin_artists     text[] not null default '{}'
);

create index if not exists people_self_lookup
  on people (self_city_key, self_country, self_age, self_star_sign);

create table if not exists matches (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  person_a     uuid not null references people(id) on delete cascade,
  person_b     uuid not null references people(id) on delete cascade,
  status       text not null default 'active' check (status in ('active', 'reported')),
  reported_by  uuid references people(id) on delete set null
);

create index if not exists matches_a on matches (person_a);
create index if not exists matches_b on matches (person_b);

-- Lock the tables down. The app talks to the database with the secret key on the
-- server, which skips these rules; nobody can read the data from a browser.
alter table people  enable row level security;
alter table matches enable row level security;

-- Newer Supabase projects don't give the API access to new tables automatically.
-- Allow only the server's secret key (the service_role) to use them.
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.people, public.matches to service_role;
