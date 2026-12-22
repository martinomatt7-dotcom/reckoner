-- Reckoner: tables for real player stats.
-- Run this once in your Supabase project's SQL editor.
-- Then put the project URL and the public "anon" key into DB in js/config.js.

-- One row per answered question
create table if not exists guesses (
  id bigint generated always as identity primary key,
  puzzle int not null,          -- puzzle number (Reckoner #N)
  q int not null,               -- question index, 0-5
  err real not null,            -- |log10(guess / answer)|; 9 means the timer ran out
  created_at timestamptz not null default now()
);

-- One row per finished day
create table if not exists results (
  id bigint generated always as identity primary key,
  puzzle int not null,
  total int not null,           -- total points for the day
  created_at timestamptz not null default now()
);

create index if not exists guesses_lookup on guesses (puzzle, q, err);
create index if not exists results_lookup on results (puzzle);

-- Anyone can add a row and read rows; nobody can edit or delete through the public key.
alter table guesses enable row level security;
alter table results enable row level security;

create policy "public insert guesses" on guesses for insert to anon with check (puzzle > 0 and q between 0 and 5 and err >= 0 and err <= 9);
create policy "public read guesses"   on guesses for select to anon using (true);
create policy "public insert results" on results for insert to anon with check (puzzle > 0 and total between 0 and 900);
create policy "public read results"   on results for select to anon using (true);
