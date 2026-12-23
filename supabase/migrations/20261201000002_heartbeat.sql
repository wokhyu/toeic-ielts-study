-- Heartbeat for the keep-alive workflow.
--
-- Supabase pauses a Free plan project after a week without enough database
-- activity. An anonymous REST read every two days did not count (RLS answers it
-- with zero rows), and the project was paused in early December 2026. The
-- keep-alive workflow now writes this row once a day through the database URL,
-- with the statement in scripts/heartbeat.sql.

create table public.heartbeat (
  id smallint primary key default 1 check (id = 1),
  beat_at timestamptz not null default now(),
  beats bigint not null default 0 check (beats >= 0)
);

comment on table public.heartbeat is
  'One row that the keep-alive workflow writes once a day so the Free plan project is not paused for inactivity. Not exposed through the API.';
comment on column public.heartbeat.id is 'Always 1: the table holds a single row.';
comment on column public.heartbeat.beat_at is 'When the keep-alive workflow last wrote the row.';
comment on column public.heartbeat.beats is 'How many times the workflow has written the row.';

-- RLS on and no policy: only the database owner, which the workflow connects as,
-- reads or writes the row.
alter table public.heartbeat enable row level security;
revoke all on public.heartbeat from anon, authenticated;

insert into public.heartbeat (id) values (1);
