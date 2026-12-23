-- Admin reports: per-student attendance, category averages and trend.
-- Attended = session assessed; missed = practice date before p_today and not assessed.
-- Run after portal_rakah_count_v25.sql.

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
        'scored', count(*) filter (where a.scored_at is not null)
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
          a.prompts,
          a.score_h, a.score_t, a.score_r, a.score_s, a.score_w, a.score_c,
          (select avg(v) from unnest(array[a.score_h, a.score_t, a.score_r, a.score_s, a.score_w, a.score_c]) v) as avg6,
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
          count(x.student_id) filter (where x.scored_at is not null)::int as attended,
          count(x.student_id) filter (where x.scored_at is null and x.practice_date < v_today)::int as missed,
          count(x.student_id) filter (
            where x.scored_at is null and (x.practice_date is null or x.practice_date >= v_today)
          )::int as upcoming,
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

revoke all on function public.portal_admin_student_stats(int, date) from public;
grant execute on function public.portal_admin_student_stats(int, date) to authenticated;
