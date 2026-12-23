-- Student import: never create or change a student into a duplicate.
-- Duplicate = same mobile + same name (ignoring case and extra spaces) + same date of birth.
-- If either side has no date of birth, name + mobile is enough to count as a duplicate.
-- Run after portal_progress_v22.sql.

create or replace function public.portal_norm_name(p_name text)
returns text
language sql
immutable
as $$
  select lower(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'));
$$;

create or replace function public.portal_admin_import_students(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r jsonb;
  v_id uuid;
  v_dup public.portal_students;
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
  skipped int := 0;
  errors jsonb := '[]'::jsonb;
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb))
  loop
    begin
      v_name := nullif(regexp_replace(trim(coalesce(r->>'full_name', '')), '\s+', ' ', 'g'), '');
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
        select coalesce(array_agg(distinct p.n order by p.n), '{}')
        into v_paras
        from (
          select x.value::int as n
          from jsonb_array_elements_text(coalesce(r->'completed_paras', '[]'::jsonb)) as x(value)
        ) p
        where p.n between 1 and 30;
      end if;

      v_id := nullif(trim(coalesce(r->>'id', '')), '')::uuid;
      if v_id is not null and not exists (select 1 from public.portal_students where id = v_id) then
        raise exception 'Student ID not found (leave it blank for new students)';
      end if;

      -- Duplicate check (against the database and earlier rows of this same upload).
      select * into v_dup
      from public.portal_students s
      where s.mobile = v_mobile
        and public.portal_norm_name(s.full_name) = public.portal_norm_name(v_name)
        and (v_dob is null or s.date_of_birth is null or s.date_of_birth = v_dob)
        and (v_id is null or s.id <> v_id)
      limit 1;

      if found then
        skipped := skipped + 1;
        errors := errors || jsonb_build_object(
          'row', r->'row',
          'message', format(
            'Duplicate skipped: %s (%s%s) already exists',
            v_dup.full_name,
            v_dup.mobile,
            case when v_dup.date_of_birth is not null then ', DOB ' || v_dup.date_of_birth::text else '' end
          )
        );
        continue;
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

  return jsonb_build_object(
    'inserted', inserted,
    'updated', updated,
    'skipped', skipped,
    'errors', errors
  );
end;
$$;

revoke all on function public.portal_admin_import_students(jsonb) from public;
grant execute on function public.portal_admin_import_students(jsonb) to authenticated;
