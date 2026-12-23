-- Run once a day by .github/workflows/keep-alive.yml through the production
-- database URL. A real write keeps the Supabase Free plan project from pausing.
-- It recreates the row if it is ever deleted.
insert into public.heartbeat as h (id, beat_at, beats)
values (1, now(), 1)
on conflict (id) do update set beat_at = excluded.beat_at, beats = h.beats + 1
returning beats, beat_at;
