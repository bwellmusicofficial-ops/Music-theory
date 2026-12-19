-- 0008: a harmless heartbeat so the free-plan project is not paused for inactivity.
-- Supabase pauses a Free project with too little *database* activity in a week; a
-- refused read (what the keep-alive workflow made before) may not count. This function
-- runs a real query, returns the number 1, and reads no table, so it exposes nothing.
-- Numbered 0008 because 0007 is reserved for the mastery tables (docs/mastery-and-retention.md).
-- Safe to run more than once.

create or replace function public.keep_alive()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$ select 1 $$;

revoke all on function public.keep_alive() from public;
grant execute on function public.keep_alive() to anon, authenticated;
