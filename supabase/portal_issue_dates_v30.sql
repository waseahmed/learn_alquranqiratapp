-- Corrections are kept per class date, so a mentor can mark the same page on different days.
-- Run after portal_indopak_pages_v29.sql.

alter table public.portal_recitation_issues
  add column if not exists session_date date;

update public.portal_recitation_issues
set session_date = created_at::date
where session_date is null;

alter table public.portal_recitation_issues
  alter column session_date set default (current_date),
  alter column session_date set not null;

do $$
declare
  cname text;
begin
  for cname in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'portal_recitation_issues'
      and con.contype = 'u'
  loop
    execute format('alter table public.portal_recitation_issues drop constraint %I', cname);
  end loop;
end $$;

alter table public.portal_recitation_issues
  add constraint portal_recitation_issues_huruf_day_key
  unique (student_id, session_date, surah_no, ayah_no, word_pos, letter_index);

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
    'session_date', i.session_date,
    'created_at', i.created_at,
    'updated_at', i.updated_at
  );
$$;

drop function if exists public.portal_admin_save_issue(uuid, int, int, int, int, int, int, text, text, text[], text);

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
  p_note text,
  p_session_date date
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
  v_day date := coalesce(p_session_date, current_date);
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
    student_id, session_date, juz_no, page_no, surah_no, ayah_no, word_pos, letter_index,
    letter_text, word_text, issue_types, note, created_by
  ) values (
    p_student_id, v_day, p_juz, p_page, p_surah, p_ayah, p_word_pos, p_letter_index,
    p_letter_text, p_word_text, v_types, v_note, auth.uid()
  )
  on conflict (student_id, session_date, surah_no, ayah_no, word_pos, letter_index) do update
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

revoke all on function public.portal_admin_save_issue(uuid, int, int, int, int, int, int, text, text, text[], text, date) from public;
grant execute on function public.portal_admin_save_issue(uuid, int, int, int, int, int, int, text, text, text[], text, date) to authenticated;
