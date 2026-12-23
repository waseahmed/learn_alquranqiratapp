-- Daily attendance taken by the admin / mentor.
-- Run after portal_admin_reports_v26.sql.
--
-- A session is "attended" when it is marked present/late, or when no status was
-- recorded but the mentor scored it. "absent" counts as missed. "excused" is left
-- out of attendance figures. A past, unmarked and unscored session still counts as missed.

alter table public.portal_assessment_sessions
  add column if not exists attendance text
    check (attendance is null or attendance in ('present', 'late', 'absent', 'excused')),
  add column if not exists attendance_marked_at timestamptz,
  add column if not exists attendance_marked_by uuid;

-- Expose the attendance status wherever a session is returned (admin + student views).
create or replace function public.portal_session_json(s public.portal_assessment_sessions)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'id', s.id,
    'round_no', s.round_no,
    'round_title', s.round_title,
    'session_no', s.session_no,
    'practice_date', s.practice_date,
    'taraweeh_session', s.taraweeh_session,
    'assigned_para', s.assigned_para,
    'safha_range', s.safha_range,
    'rakah_range', s.rakah_range,
    'score_h', s.score_h,
    'score_t', s.score_t,
    'score_r', s.score_r,
    'score_s', s.score_s,
    'score_w', s.score_w,
    'score_c', s.score_c,
    'prompts', s.prompts,
    'corrections', s.corrections,
    'scored_at', s.scored_at,
    'attendance', s.attendance
  );
$$;

-- Save attendance for many sessions at once.
-- p_rows: [{"id": "<session uuid>", "status": "present|late|absent|excused|null"}]
create or replace function public.portal_admin_save_attendance(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_status text;
  v_count int := 0;
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb))
  loop
    v_status := nullif(trim(coalesce(v_item->>'status', '')), '');
    if v_status is not null and v_status not in ('present', 'late', 'absent', 'excused') then
      raise exception 'Invalid attendance status: %', v_status;
    end if;

    update public.portal_assessment_sessions
    set attendance = v_status,
        attendance_marked_at = case when v_status is null then null else now() end,
        attendance_marked_by = case when v_status is null then null else auth.uid() end,
        updated_at = now()
    where id = (v_item->>'id')::uuid;

    if found then
      v_count := v_count + 1;
    end if;
  end loop;

  return jsonb_build_object('saved', v_count);
end;
$$;

-- Entering scores means the student was there: flip absent/excused to present.
create or replace function public.portal_admin_save_score(
  p_session_id uuid,
  p_h int,
  p_t int,
  p_r int,
  p_s int,
  p_w int,
  p_c int,
  p_prompts int,
  p_corrections text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.portal_assessment_sessions;
  any_score boolean;
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  any_score := coalesce(p_h, p_t, p_r, p_s, p_w, p_c) is not null;

  update public.portal_assessment_sessions
  set score_h = p_h,
      score_t = p_t,
      score_r = p_r,
      score_s = p_s,
      score_w = p_w,
      score_c = p_c,
      prompts = p_prompts,
      corrections = nullif(trim(coalesce(p_corrections, '')), ''),
      scored_at = case when any_score then coalesce(scored_at, now()) else null end,
      scored_by = case when any_score then auth.uid() else null end,
      attendance = case
        when any_score and attendance in ('absent', 'excused') then 'present'
        else attendance
      end,
      updated_at = now()
  where id = p_session_id
  returning * into v_row;

  if not found then
    raise exception 'Session not found';
  end if;

  return public.portal_session_json(v_row);
end;
$$;

-- Class stats now honour the attendance status.
create or replace function public.portal_admin_student_stats(
  p_round int default null,
  p_today date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := coalesce(p_today, (now() at time zone 'Asia/Kolkata')::date);
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  return jsonb_build_object(
    'today', v_today,
    'pending', (select count(*) from public.portal_students where status = 'pending'),
    'rounds', coalesce(
      (select jsonb_agg(distinct a.round_no order by a.round_no) from public.portal_assessment_sessions a),
      '[]'::jsonb
    ),
    'today_sessions', (
      select jsonb_build_object(
        'planned', count(*),
        'scored', count(*) filter (where a.scored_at is not null),
        'marked', count(*) filter (where a.attendance is not null or a.scored_at is not null)
      )
      from public.portal_assessment_sessions a
      join public.portal_students s on s.id = a.student_id
      where a.practice_date = v_today and s.status = 'approved'
    ),
    'students', coalesce((
      with sess as (
        select
          a.student_id,
          a.practice_date,
          a.scored_at,
          a.attendance,
          a.prompts,
          a.score_h, a.score_t, a.score_r, a.score_s, a.score_w, a.score_c,
          (select avg(v) from unnest(array[a.score_h, a.score_t, a.score_r, a.score_s, a.score_w, a.score_c]) v) as avg6,
          case
            when a.attendance in ('present', 'late') then 'attended'
            when a.attendance = 'absent' then 'missed'
            when a.attendance = 'excused' then 'excused'
            when a.scored_at is not null then 'attended'
            when a.practice_date < v_today then 'missed'
            else 'upcoming'
          end as att,
          case when a.scored_at is not null then
            row_number() over (
              partition by a.student_id, (a.scored_at is not null)
              order by a.practice_date desc nulls last, a.round_no desc, a.session_no desc
            )
          end as rn
        from public.portal_assessment_sessions a
        where p_round is null or a.round_no = p_round
      ),
      per_student as (
        select
          s.id,
          s.full_name,
          s.photo_path,
          s.mentor_name,
          s.mobile,
          s.login_enabled,
          count(x.student_id)::int as total,
          count(x.student_id) filter (where x.att = 'attended')::int as attended,
          count(x.student_id) filter (where x.att = 'missed')::int as missed,
          count(x.student_id) filter (where x.att = 'excused')::int as excused,
          count(x.student_id) filter (where x.att = 'upcoming')::int as upcoming,
          round(avg(x.score_h), 2) as avg_h,
          round(avg(x.score_t), 2) as avg_t,
          round(avg(x.score_r), 2) as avg_r,
          round(avg(x.score_s), 2) as avg_s,
          round(avg(x.score_w), 2) as avg_w,
          round(avg(x.score_c), 2) as avg_c,
          round(avg(x.avg6), 2) as avg_overall,
          coalesce(sum(x.prompts), 0)::int as prompts,
          round(avg(x.avg6) filter (where x.rn <= 3), 2) as recent_avg,
          round(avg(x.avg6) filter (where x.rn between 4 and 6), 2) as prev_avg,
          max(x.practice_date) filter (where x.scored_at is not null) as last_scored_date
        from public.portal_students s
        left join sess x on x.student_id = s.id
        where s.status = 'approved'
        group by s.id
      )
      select jsonb_agg(to_jsonb(p) order by p.full_name) from per_student p
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.portal_admin_save_attendance(jsonb) from public;
grant execute on function public.portal_admin_save_attendance(jsonb) to authenticated;
