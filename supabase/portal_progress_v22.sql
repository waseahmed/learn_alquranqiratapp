-- Student progress: login enable/disable, mentor, Taraweeh plan sessions with daily
-- mentor assessment scores, bulk Excel imports, and student "My progress".
-- Run after portal_students_v21.sql.

alter table public.portal_students enable row level security;

alter table public.portal_students
  add column if not exists login_enabled boolean not null default true,
  add column if not exists mentor_name text;

alter table public.portal_students alter column date_of_birth drop not null;

create table if not exists public.portal_assessment_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.portal_students (id) on delete cascade,
  round_no int not null default 1,
  round_title text,
  session_no int not null,
  practice_date date,
  taraweeh_session text,
  assigned_para text,
  safha_range text,
  rakah_range text,
  score_h smallint check (score_h between 1 and 10),
  score_t smallint check (score_t between 1 and 10),
  score_r smallint check (score_r between 1 and 10),
  score_s smallint check (score_s between 1 and 10),
  score_w smallint check (score_w between 1 and 10),
  score_c smallint check (score_c between 1 and 10),
  prompts int check (prompts >= 0),
  corrections text,
  scored_at timestamptz,
  scored_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, round_no, session_no)
);

create index if not exists portal_assessment_sessions_date_idx
  on public.portal_assessment_sessions (practice_date);

alter table public.portal_assessment_sessions enable row level security;

create or replace function public.portal_rakah_count(p_range text)
returns int
language plpgsql
immutable
as $$
declare
  parts text[];
begin
  if coalesce(trim(p_range), '') = '' then
    return 0;
  end if;
  parts := regexp_match(p_range, '(\d+)\s*[-–]\s*(\d+)');
  if parts is null then
    return case when p_range ~ '^\s*\d+\s*$' then 1 else 0 end;
  end if;
  return greatest(0, parts[2]::int - parts[1]::int + 1);
end;
$$;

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
    'scored_at', s.scored_at
  );
$$;

create or replace function public.portal_student_json(s public.portal_students)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'id', s.id,
    'full_name', s.full_name,
    'date_of_birth', s.date_of_birth,
    'is_hafiz', s.is_hafiz,
    'completed_paras', s.completed_paras,
    'mobile', s.mobile,
    'photo_path', s.photo_path,
    'status', s.status,
    'login_enabled', s.login_enabled,
    'mentor_name', s.mentor_name,
    'created_at', s.created_at
  );
$$;

-- Phone lookup: approved and login-enabled only.
create or replace function public.portal_phone_lookup(p_mobile text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mobile text;
  approved jsonb;
  pending_count int;
  disabled_count int;
begin
  v_mobile := public.portal_normalize_mobile(p_mobile);
  if v_mobile is null then
    return jsonb_build_object('students', '[]'::jsonb, 'pending', 0, 'disabled', 0);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id,
    'full_name', s.full_name,
    'photo_path', s.photo_path,
    'date_of_birth', s.date_of_birth,
    'is_hafiz', s.is_hafiz
  ) order by s.full_name), '[]'::jsonb)
  into approved
  from public.portal_students s
  where s.mobile = v_mobile and s.status = 'approved' and s.login_enabled;

  select count(*)::int into pending_count
  from public.portal_students s
  where s.mobile = v_mobile and s.status = 'pending';

  select count(*)::int into disabled_count
  from public.portal_students s
  where s.mobile = v_mobile and s.status = 'approved' and not s.login_enabled;

  return jsonb_build_object(
    'students', approved,
    'pending', pending_count,
    'disabled', disabled_count
  );
end;
$$;

create or replace function public.portal_admin_list_students()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  return coalesce((
    select jsonb_agg(public.portal_student_json(s) order by
      case s.status when 'pending' then 0 when 'approved' then 1 else 2 end,
      s.created_at desc)
    from public.portal_students s
  ), '[]'::jsonb);
end;
$$;

create or replace function public.portal_admin_set_login(p_id uuid, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;
  update public.portal_students
  set login_enabled = coalesce(p_enabled, false)
  where id = p_id;
  if not found then
    raise exception 'Student not found';
  end if;
end;
$$;

create or replace function public.portal_admin_set_mentor(p_id uuid, p_mentor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;
  update public.portal_students
  set mentor_name = nullif(trim(coalesce(p_mentor, '')), '')
  where id = p_id;
end;
$$;

-- Overview: one row per non-rejected student with score summary.
create or replace function public.portal_admin_progress_overview()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  return coalesce((
    select jsonb_agg(
      public.portal_student_json(s) || jsonb_build_object(
        'sessions_total', coalesce(agg.total, 0),
        'sessions_scored', coalesce(agg.scored, 0),
        'rakahs_total', coalesce(agg.rakahs, 0),
        'avg_h', agg.avg_h,
        'avg_t', agg.avg_t,
        'avg_r', agg.avg_r,
        'avg_s', agg.avg_s,
        'avg_w', agg.avg_w,
        'avg_c', agg.avg_c,
        'avg_overall', agg.avg_overall,
        'prompts_total', coalesce(agg.prompts, 0),
        'last_scored_date', agg.last_scored_date,
        'next_session_date', agg.next_date,
        'next_session_para', agg.next_para
      )
      order by s.full_name
    )
    from public.portal_students s
    left join lateral (
      select
        count(*)::int as total,
        count(*) filter (where a.scored_at is not null)::int as scored,
        sum(public.portal_rakah_count(a.rakah_range))::int as rakahs,
        round(avg(a.score_h), 1) as avg_h,
        round(avg(a.score_t), 1) as avg_t,
        round(avg(a.score_r), 1) as avg_r,
        round(avg(a.score_s), 1) as avg_s,
        round(avg(a.score_w), 1) as avg_w,
        round(avg(a.score_c), 1) as avg_c,
        round(avg((
          select avg(v) from unnest(array[a.score_h, a.score_t, a.score_r, a.score_s, a.score_w, a.score_c]) v
        )), 1) as avg_overall,
        sum(a.prompts)::int as prompts,
        max(a.practice_date) filter (where a.scored_at is not null) as last_scored_date,
        min(a.practice_date) filter (where a.scored_at is null and a.practice_date >= current_date) as next_date,
        (array_agg(a.assigned_para order by a.practice_date)
          filter (where a.scored_at is null and a.practice_date >= current_date))[1] as next_para
      from public.portal_assessment_sessions a
      where a.student_id = s.id
    ) agg on true
    where s.status <> 'rejected'
  ), '[]'::jsonb);
end;
$$;

create or replace function public.portal_admin_student_sheet(p_student_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  st public.portal_students;
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  select * into st from public.portal_students where id = p_student_id;
  if not found then
    raise exception 'Student not found';
  end if;

  return jsonb_build_object(
    'student', public.portal_student_json(st),
    'sessions', coalesce((
      select jsonb_agg(public.portal_session_json(a) order by a.round_no, a.session_no)
      from public.portal_assessment_sessions a
      where a.student_id = p_student_id
    ), '[]'::jsonb)
  );
end;
$$;

-- All plan sessions on one practice date (daily score entry).
create or replace function public.portal_admin_sessions_on(p_date date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  return coalesce((
    select jsonb_agg(
      public.portal_session_json(a) || jsonb_build_object(
        'student_id', s.id,
        'full_name', s.full_name,
        'photo_path', s.photo_path,
        'mentor_name', s.mentor_name
      )
      order by s.full_name, a.session_no
    )
    from public.portal_assessment_sessions a
    join public.portal_students s on s.id = a.student_id
    where a.practice_date = p_date and s.status <> 'rejected'
  ), '[]'::jsonb);
end;
$$;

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
      updated_at = now()
  where id = p_session_id
  returning * into v_row;

  if not found then
    raise exception 'Session not found';
  end if;

  return public.portal_session_json(v_row);
end;
$$;

create or replace function public.portal_import_int(p_value jsonb)
returns int
language plpgsql
immutable
as $$
declare
  t text;
begin
  if p_value is null or jsonb_typeof(p_value) = 'null' then
    return null;
  end if;
  t := trim(both '"' from p_value::text);
  if t ~ '^\s*-?\d+(\.0+)?\s*$' then
    return round(t::numeric)::int;
  end if;
  return null;
end;
$$;

-- Bulk import / update students. Rows: id?, full_name, date_of_birth?, mobile,
-- is_hafiz?, completed_paras? (int array), mentor_name?, status?, login_enabled?, row?
create or replace function public.portal_admin_import_students(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r jsonb;
  v_id uuid;
  v_name text;
  v_mobile text;
  v_dob date;
  v_hafiz boolean;
  v_paras int[];
  v_status text;
  v_login boolean;
  v_mentor text;
  inserted int := 0;
  updated int := 0;
  errors jsonb := '[]'::jsonb;
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb))
  loop
    begin
      v_name := nullif(trim(coalesce(r->>'full_name', '')), '');
      v_mobile := public.portal_normalize_mobile(r->>'mobile');
      if v_name is null then
        raise exception 'Name is required';
      end if;
      if v_mobile is null or length(v_mobile) < 10 or length(v_mobile) > 15 then
        raise exception 'Mobile must be 10–15 digits';
      end if;

      v_dob := nullif(trim(coalesce(r->>'date_of_birth', '')), '')::date;
      v_hafiz := coalesce((r->>'is_hafiz')::boolean, false);
      v_mentor := nullif(trim(coalesce(r->>'mentor_name', '')), '');
      v_status := coalesce(nullif(lower(trim(coalesce(r->>'status', ''))), ''), 'approved');
      if v_status not in ('pending', 'approved', 'rejected') then
        raise exception 'Status must be approved, pending or rejected';
      end if;
      v_login := coalesce((r->>'login_enabled')::boolean, true);

      if v_hafiz then
        v_paras := '{}';
      else
        select coalesce(array_agg(distinct n order by n), '{}')
        into v_paras
        from (
          select x.value::int as n
          from jsonb_array_elements_text(coalesce(r->'completed_paras', '[]'::jsonb)) as x(value)
        ) p
        where n between 1 and 30;
      end if;

      v_id := nullif(trim(coalesce(r->>'id', '')), '')::uuid;
      if v_id is not null and not exists (select 1 from public.portal_students where id = v_id) then
        raise exception 'Student ID not found (leave it blank for new students)';
      end if;
      if v_id is null then
        select id into v_id
        from public.portal_students
        where mobile = v_mobile and lower(full_name) = lower(v_name)
        limit 1;
      end if;

      if v_id is null then
        insert into public.portal_students (
          full_name, date_of_birth, is_hafiz, completed_paras, mobile,
          status, login_enabled, mentor_name, reviewed_at
        )
        values (
          v_name, v_dob, v_hafiz, v_paras, v_mobile,
          v_status, v_login, v_mentor, case when v_status <> 'pending' then now() end
        );
        inserted := inserted + 1;
      else
        update public.portal_students
        set full_name = v_name,
            date_of_birth = coalesce(v_dob, date_of_birth),
            is_hafiz = v_hafiz,
            completed_paras = v_paras,
            mobile = v_mobile,
            status = v_status,
            login_enabled = v_login,
            mentor_name = coalesce(v_mentor, mentor_name),
            reviewed_at = case when status is distinct from v_status then now() else reviewed_at end
        where id = v_id;
        updated := updated + 1;
      end if;
    exception when others then
      errors := errors || jsonb_build_object('row', r->'row', 'message', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('inserted', inserted, 'updated', updated, 'errors', errors);
end;
$$;

-- Bulk import Taraweeh plan rows. Rows: student_id? | mobile + full_name, round_no?,
-- round_title?, session_no, practice_date?, taraweeh_session?, assigned_para?,
-- safha_range?, rakah_range?, mentor_name?, score_h..score_c?, prompts?, corrections?, row?
-- Blank score cells leave existing scores unchanged.
create or replace function public.portal_admin_import_plan(p_rows jsonb, p_replace boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r jsonb;
  v_student uuid;
  v_mobile text;
  v_name text;
  v_round int;
  v_session int;
  v_match_count int;
  v_mentor text;
  v_h int; v_t int; v_r int; v_s int; v_w int; v_c int; v_prompts int;
  v_corr text;
  v_has_scores boolean;
  upserted int := 0;
  errors jsonb := '[]'::jsonb;
  cleared jsonb := '[]'::jsonb;
  v_key text;
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb))
  loop
    begin
      v_student := nullif(trim(coalesce(r->>'student_id', '')), '')::uuid;
      v_mobile := public.portal_normalize_mobile(r->>'mobile');
      v_name := nullif(trim(coalesce(r->>'full_name', '')), '');

      if v_student is not null then
        if not exists (select 1 from public.portal_students where id = v_student) then
          raise exception 'Student ID not found';
        end if;
      else
        if v_mobile is null then
          raise exception 'Student ID or mobile is required';
        end if;
        select count(*) into v_match_count
        from public.portal_students
        where mobile = v_mobile
          and (v_name is null or lower(full_name) = lower(v_name));
        if v_match_count = 0 then
          raise exception 'No student found for this mobile/name';
        elsif v_match_count > 1 then
          raise exception 'More than one student matches; fill Student ID';
        end if;
        select id into v_student
        from public.portal_students
        where mobile = v_mobile
          and (v_name is null or lower(full_name) = lower(v_name));
      end if;

      v_round := coalesce(public.portal_import_int(r->'round_no'), 1);
      v_session := public.portal_import_int(r->'session_no');
      if v_session is null or v_session < 1 then
        raise exception 'Session # is required';
      end if;

      v_key := v_student::text || ':' || v_round::text;
      if p_replace and not cleared ? v_key then
        delete from public.portal_assessment_sessions
        where student_id = v_student and round_no = v_round and scored_at is null;
        cleared := cleared || to_jsonb(v_key);
      end if;

      v_h := public.portal_import_int(r->'score_h');
      v_t := public.portal_import_int(r->'score_t');
      v_r := public.portal_import_int(r->'score_r');
      v_s := public.portal_import_int(r->'score_s');
      v_w := public.portal_import_int(r->'score_w');
      v_c := public.portal_import_int(r->'score_c');
      v_prompts := public.portal_import_int(r->'prompts');
      v_corr := nullif(trim(coalesce(r->>'corrections', '')), '');
      v_has_scores := coalesce(v_h, v_t, v_r, v_s, v_w, v_c) is not null;

      insert into public.portal_assessment_sessions as a (
        student_id, round_no, round_title, session_no, practice_date, taraweeh_session,
        assigned_para, safha_range, rakah_range,
        score_h, score_t, score_r, score_s, score_w, score_c, prompts, corrections, scored_at
      )
      values (
        v_student,
        v_round,
        nullif(trim(coalesce(r->>'round_title', '')), ''),
        v_session,
        nullif(trim(coalesce(r->>'practice_date', '')), '')::date,
        nullif(trim(coalesce(r->>'taraweeh_session', '')), ''),
        nullif(trim(coalesce(r->>'assigned_para', '')), ''),
        nullif(trim(coalesce(r->>'safha_range', '')), ''),
        nullif(trim(coalesce(r->>'rakah_range', '')), ''),
        v_h, v_t, v_r, v_s, v_w, v_c, v_prompts, v_corr,
        case when v_has_scores then now() end
      )
      on conflict (student_id, round_no, session_no) do update
      set round_title = coalesce(excluded.round_title, a.round_title),
          practice_date = coalesce(excluded.practice_date, a.practice_date),
          taraweeh_session = coalesce(excluded.taraweeh_session, a.taraweeh_session),
          assigned_para = coalesce(excluded.assigned_para, a.assigned_para),
          safha_range = coalesce(excluded.safha_range, a.safha_range),
          rakah_range = coalesce(excluded.rakah_range, a.rakah_range),
          score_h = coalesce(excluded.score_h, a.score_h),
          score_t = coalesce(excluded.score_t, a.score_t),
          score_r = coalesce(excluded.score_r, a.score_r),
          score_s = coalesce(excluded.score_s, a.score_s),
          score_w = coalesce(excluded.score_w, a.score_w),
          score_c = coalesce(excluded.score_c, a.score_c),
          prompts = coalesce(excluded.prompts, a.prompts),
          corrections = coalesce(excluded.corrections, a.corrections),
          scored_at = case when v_has_scores then coalesce(a.scored_at, now()) else a.scored_at end,
          updated_at = now();

      v_mentor := nullif(trim(coalesce(r->>'mentor_name', '')), '');
      if v_mentor is not null then
        update public.portal_students set mentor_name = v_mentor where id = v_student;
      end if;

      upserted := upserted + 1;
    exception when others then
      errors := errors || jsonb_build_object('row', r->'row', 'message', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('upserted', upserted, 'errors', errors);
end;
$$;

-- Plan + scores export for the template download (all students).
create or replace function public.portal_admin_export_plan()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  return coalesce((
    select jsonb_agg(
      public.portal_session_json(a) || jsonb_build_object(
        'student_id', s.id,
        'full_name', s.full_name,
        'mobile', s.mobile,
        'mentor_name', s.mentor_name
      )
      order by s.full_name, a.round_no, a.session_no
    )
    from public.portal_assessment_sessions a
    join public.portal_students s on s.id = a.student_id
  ), '[]'::jsonb);
end;
$$;

-- Student self-view. Requires the mobile the student signed in with.
create or replace function public.portal_student_progress(p_student_id uuid, p_mobile text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  st public.portal_students;
begin
  select * into st
  from public.portal_students
  where id = p_student_id
    and mobile = public.portal_normalize_mobile(p_mobile)
    and status = 'approved'
    and login_enabled;
  if not found then
    raise exception 'Student session is no longer valid. Please sign in again.';
  end if;

  return jsonb_build_object(
    'student', public.portal_student_json(st),
    'sessions', coalesce((
      select jsonb_agg(public.portal_session_json(a) order by a.round_no, a.session_no)
      from public.portal_assessment_sessions a
      where a.student_id = p_student_id
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.portal_phone_lookup(text) from public;
revoke all on function public.portal_admin_list_students() from public;
revoke all on function public.portal_admin_set_login(uuid, boolean) from public;
revoke all on function public.portal_admin_set_mentor(uuid, text) from public;
revoke all on function public.portal_admin_progress_overview() from public;
revoke all on function public.portal_admin_student_sheet(uuid) from public;
revoke all on function public.portal_admin_sessions_on(date) from public;
revoke all on function public.portal_admin_save_score(uuid, int, int, int, int, int, int, int, text) from public;
revoke all on function public.portal_admin_import_students(jsonb) from public;
revoke all on function public.portal_admin_import_plan(jsonb, boolean) from public;
revoke all on function public.portal_admin_export_plan() from public;
revoke all on function public.portal_student_progress(uuid, text) from public;

grant execute on function public.portal_phone_lookup(text) to anon, authenticated;
grant execute on function public.portal_admin_list_students() to authenticated;
grant execute on function public.portal_admin_set_login(uuid, boolean) to authenticated;
grant execute on function public.portal_admin_set_mentor(uuid, text) to authenticated;
grant execute on function public.portal_admin_progress_overview() to authenticated;
grant execute on function public.portal_admin_student_sheet(uuid) to authenticated;
grant execute on function public.portal_admin_sessions_on(date) to authenticated;
grant execute on function public.portal_admin_save_score(uuid, int, int, int, int, int, int, int, text) to authenticated;
grant execute on function public.portal_admin_import_students(jsonb) to authenticated;
grant execute on function public.portal_admin_import_plan(jsonb, boolean) to authenticated;
grant execute on function public.portal_admin_export_plan() to authenticated;
grant execute on function public.portal_student_progress(uuid, text) to anon, authenticated;
