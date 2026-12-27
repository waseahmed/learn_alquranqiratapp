-- Mentor corrections on a huruf: tajweed issues and notes the student can read.
-- Run after portal_attendance_v27.sql.

create table if not exists public.portal_recitation_issues (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.portal_students (id) on delete cascade,
  juz_no smallint not null check (juz_no between 1 and 30),
  page_no smallint not null check (page_no between 1 and 604),
  surah_no smallint not null check (surah_no between 1 and 114),
  ayah_no smallint not null check (ayah_no >= 1),
  word_pos smallint not null check (word_pos >= 1),
  letter_index smallint not null check (letter_index >= 0),
  letter_text text not null,
  word_text text not null,
  issue_types text[] not null default '{}',
  note text,
  status text not null default 'open' check (status in ('open', 'corrected')),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, surah_no, ayah_no, word_pos, letter_index)
);

create index if not exists portal_recitation_issues_student_idx
  on public.portal_recitation_issues (student_id, status, page_no);

alter table public.portal_recitation_issues enable row level security;

create or replace function public.portal_issue_json(i public.portal_recitation_issues)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'id', i.id,
    'student_id', i.student_id,
    'juz_no', i.juz_no,
    'page_no', i.page_no,
    'surah_no', i.surah_no,
    'ayah_no', i.ayah_no,
    'word_pos', i.word_pos,
    'letter_index', i.letter_index,
    'letter_text', i.letter_text,
    'word_text', i.word_text,
    'issue_types', to_jsonb(i.issue_types),
    'note', i.note,
    'status', i.status,
    'created_at', i.created_at,
    'updated_at', i.updated_at
  );
$$;

create or replace function public.portal_admin_list_issues(p_student_id uuid)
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
    select jsonb_agg(public.portal_issue_json(i) order by i.page_no, i.surah_no, i.ayah_no, i.word_pos, i.letter_index)
    from public.portal_recitation_issues i
    where i.student_id = p_student_id
  ), '[]'::jsonb);
end;
$$;

-- One row per huruf. Saving again updates the same huruf.
create or replace function public.portal_admin_save_issue(
  p_student_id uuid,
  p_juz int,
  p_page int,
  p_surah int,
  p_ayah int,
  p_word_pos int,
  p_letter_index int,
  p_letter_text text,
  p_word_text text,
  p_issue_types text[],
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.portal_recitation_issues;
  v_types text[];
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  if not exists (select 1 from public.portal_students where id = p_student_id and status = 'approved') then
    raise exception 'Student not found';
  end if;

  select coalesce(array_agg(distinct t), '{}')
    into v_types
  from unnest(coalesce(p_issue_types, '{}')) t
  where t in ('madd', 'ghunnah', 'qalqalah', 'ikhfa', 'waqf', 'other');

  if coalesce(array_length(v_types, 1), 0) = 0 and v_note is null then
    raise exception 'Choose a tajweed issue or write a note';
  end if;

  insert into public.portal_recitation_issues (
    student_id, juz_no, page_no, surah_no, ayah_no, word_pos, letter_index,
    letter_text, word_text, issue_types, note, created_by
  ) values (
    p_student_id, p_juz, p_page, p_surah, p_ayah, p_word_pos, p_letter_index,
    p_letter_text, p_word_text, v_types, v_note, auth.uid()
  )
  on conflict (student_id, surah_no, ayah_no, word_pos, letter_index) do update
    set juz_no = excluded.juz_no,
        page_no = excluded.page_no,
        letter_text = excluded.letter_text,
        word_text = excluded.word_text,
        issue_types = excluded.issue_types,
        note = excluded.note,
        status = 'open',
        updated_at = now()
  returning * into v_row;

  return public.portal_issue_json(v_row);
end;
$$;

create or replace function public.portal_admin_set_issue_status(p_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.portal_recitation_issues;
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;
  if p_status not in ('open', 'corrected') then
    raise exception 'Invalid status';
  end if;

  update public.portal_recitation_issues
  set status = p_status, updated_at = now()
  where id = p_id
  returning * into v_row;

  if not found then
    raise exception 'Correction not found';
  end if;
  return public.portal_issue_json(v_row);
end;
$$;

create or replace function public.portal_admin_delete_issue(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;
  delete from public.portal_recitation_issues where id = p_id;
  return jsonb_build_object('deleted', found);
end;
$$;

create or replace function public.portal_student_issues(p_student_id uuid, p_mobile text)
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

  return coalesce((
    select jsonb_agg(public.portal_issue_json(i) order by i.status, i.page_no, i.surah_no, i.ayah_no, i.word_pos, i.letter_index)
    from public.portal_recitation_issues i
    where i.student_id = p_student_id
  ), '[]'::jsonb);
end;
$$;

-- Student marks a correction as practised. They can only change their own rows.
create or replace function public.portal_student_mark_issue(
  p_student_id uuid,
  p_mobile text,
  p_id uuid,
  p_corrected boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  st public.portal_students;
  v_row public.portal_recitation_issues;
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

  update public.portal_recitation_issues
  set status = case when p_corrected then 'corrected' else 'open' end,
      updated_at = now()
  where id = p_id and student_id = p_student_id
  returning * into v_row;

  if not found then
    raise exception 'Correction not found';
  end if;
  return public.portal_issue_json(v_row);
end;
$$;

revoke all on function public.portal_admin_list_issues(uuid) from public;
revoke all on function public.portal_admin_save_issue(uuid, int, int, int, int, int, int, text, text, text[], text) from public;
revoke all on function public.portal_admin_set_issue_status(uuid, text) from public;
revoke all on function public.portal_admin_delete_issue(uuid) from public;
revoke all on function public.portal_student_issues(uuid, text) from public;
revoke all on function public.portal_student_mark_issue(uuid, text, uuid, boolean) from public;

grant execute on function public.portal_admin_list_issues(uuid) to authenticated;
grant execute on function public.portal_admin_save_issue(uuid, int, int, int, int, int, int, text, text, text[], text) to authenticated;
grant execute on function public.portal_admin_set_issue_status(uuid, text) to authenticated;
grant execute on function public.portal_admin_delete_issue(uuid) to authenticated;
grant execute on function public.portal_student_issues(uuid, text) to anon, authenticated;
grant execute on function public.portal_student_mark_issue(uuid, text, uuid, boolean) to anon, authenticated;
