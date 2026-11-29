-- Default answer window: 20 seconds per question (was 10)

alter table public.live_quiz_state
  alter column timer_seconds set default 20;

update public.live_quiz_state
set timer_seconds = 20
where id = 1;