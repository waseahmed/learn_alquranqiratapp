-- Corrections can be saved with no issue chosen, or with only a category.
-- Run after portal_assessment_v31.sql.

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
  p_session_date date,
  p_assessment_type text default 'tajweed',
  p_scope text default 'harf',
  p_letter_end int default null,
  p_word_end int default null,
  p_original_text text default null,
  p_issues jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.portal_recitation_issues;
  v_types text[];
  v_issues jsonb := coalesce(p_issues, '[]'::jsonb);
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_day date := coalesce(p_session_date, current_date);
  v_scope text := coalesce(nullif(p_scope, ''), 'harf');
  v_type text := coalesce(nullif(p_assessment_type, ''), 'tajweed');
  v_item jsonb;
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  if not exists (select 1 from public.portal_students where id = p_student_id and status = 'approved') then
    raise exception 'Student not found';
  end if;

  if v_scope not in ('harf', 'word', 'ayah', 'session') then
    raise exception 'Invalid correction scope';
  end if;
  if v_type not in ('tajweed', 'recitation') then
    raise exception 'Invalid assessment type';
  end if;

  if jsonb_typeof(v_issues) <> 'array' then
    raise exception 'Issues must be a list';
  end if;

  if jsonb_array_length(v_issues) = 0 then
    select coalesce(jsonb_agg(jsonb_build_object('type', 'tajweed', 'category', t, 'subcategory', null)), '[]'::jsonb)
      into v_issues
    from unnest(coalesce(p_issue_types, '{}')) t
    where t in ('madd', 'ghunnah', 'qalqalah', 'ikhfa', 'waqf', 'other');
  end if;

  for v_item in select value from jsonb_array_elements(v_issues)
  loop
    if v_item->>'subcategory' is not null then
      if not exists (
        select 1
        from public.portal_assessment_subcategories s
        join public.portal_assessment_categories c on c.id = s.category_id
        where s.id = v_item->>'subcategory'
          and s.category_id = v_item->>'category'
          and s.active
          and c.active
      ) then
        raise exception 'Unknown assessment issue';
      end if;
    elsif not exists (
      select 1 from public.portal_assessment_categories c
      where c.id = v_item->>'category' and c.active
    ) then
      raise exception 'Unknown assessment issue';
    end if;
  end loop;

  select coalesce(array_agg(distinct value->>'category'), '{}')
    into v_types
  from jsonb_array_elements(v_issues);

  insert into public.portal_recitation_issues (
    student_id, session_date, juz_no, page_no, surah_no, ayah_no, word_pos, letter_index,
    letter_text, word_text, issue_types, note, created_by, mentor_id,
    assessment_type, scope, letter_end, word_end, original_text, issues
  ) values (
    p_student_id, v_day, p_juz, p_page, p_surah, p_ayah, greatest(p_word_pos, 0), p_letter_index,
    coalesce(p_letter_text, ''), coalesce(p_word_text, ''), v_types, v_note, auth.uid(), auth.uid(),
    v_type, v_scope, coalesce(p_letter_end, p_letter_index), coalesce(p_word_end, p_word_pos),
    coalesce(nullif(p_original_text, ''), p_word_text), v_issues
  )
  on conflict (student_id, session_date, surah_no, ayah_no, word_pos, letter_index, scope) do update
    set juz_no = excluded.juz_no,
        page_no = excluded.page_no,
        letter_text = excluded.letter_text,
        word_text = excluded.word_text,
        issue_types = excluded.issue_types,
        issues = excluded.issues,
        note = excluded.note,
        assessment_type = excluded.assessment_type,
        letter_end = excluded.letter_end,
        word_end = excluded.word_end,
        original_text = excluded.original_text,
        mentor_id = excluded.mentor_id,
        status = 'pending',
        verified_at = null,
        verified_by = null,
        updated_at = now()
  returning * into v_row;

  return public.portal_issue_json(v_row);
end;
$$;

revoke all on function public.portal_admin_save_issue(uuid, int, int, int, int, int, int, text, text, text[], text, date, text, text, int, int, text, jsonb) from public;
grant execute on function public.portal_admin_save_issue(uuid, int, int, int, int, int, int, text, text, text[], text, date, text, text, int, int, text, jsonb) to authenticated;
