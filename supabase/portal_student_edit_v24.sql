-- Admin: edit and delete students. Run after portal_import_dedupe_v23.sql.

create or replace function public.portal_admin_update_student(
  p_id uuid,
  p_full_name text,
  p_date_of_birth date,
  p_is_hafiz boolean,
  p_completed_paras int[],
  p_mobile text,
  p_mentor text,
  p_status text,
  p_login_enabled boolean,
  p_photo_path text,
  p_clear_photo boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_mobile text;
  v_paras int[];
  v_old public.portal_students;
  v_dup public.portal_students;
  v_new public.portal_students;
  v_photo text;
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  select * into v_old from public.portal_students where id = p_id;
  if not found then
    raise exception 'Student not found';
  end if;

  v_name := nullif(regexp_replace(trim(coalesce(p_full_name, '')), '\s+', ' ', 'g'), '');
  if v_name is null then
    raise exception 'Name is required';
  end if;

  v_mobile := public.portal_normalize_mobile(p_mobile);
  if v_mobile is null or length(v_mobile) < 10 or length(v_mobile) > 15 then
    raise exception 'Enter a valid mobile number (10–15 digits)';
  end if;

  if p_date_of_birth is not null and p_date_of_birth > current_date then
    raise exception 'Date of birth cannot be in the future';
  end if;

  if p_status not in ('pending', 'approved', 'rejected') then
    raise exception 'Invalid status';
  end if;

  select * into v_dup
  from public.portal_students s
  where s.id <> p_id
    and s.mobile = v_mobile
    and public.portal_norm_name(s.full_name) = public.portal_norm_name(v_name)
    and (p_date_of_birth is null or s.date_of_birth is null or s.date_of_birth = p_date_of_birth)
  limit 1;
  if found then
    raise exception 'Another student with the same name, mobile and date of birth already exists';
  end if;

  if coalesce(p_is_hafiz, false) then
    v_paras := '{}';
  else
    select coalesce(array_agg(distinct n order by n), '{}')
    into v_paras
    from unnest(coalesce(p_completed_paras, '{}')) as n
    where n between 1 and 30;
  end if;

  v_photo := case
    when coalesce(p_clear_photo, false) then null
    when nullif(trim(coalesce(p_photo_path, '')), '') is not null then trim(p_photo_path)
    else v_old.photo_path
  end;

  update public.portal_students
  set full_name = v_name,
      date_of_birth = p_date_of_birth,
      is_hafiz = coalesce(p_is_hafiz, false),
      completed_paras = v_paras,
      mobile = v_mobile,
      mentor_name = nullif(trim(coalesce(p_mentor, '')), ''),
      status = p_status,
      login_enabled = coalesce(p_login_enabled, true),
      photo_path = v_photo,
      reviewed_at = case when status is distinct from p_status then now() else reviewed_at end
  where id = p_id
  returning * into v_new;

  return jsonb_build_object(
    'student', public.portal_student_json(v_new),
    'old_photo_path', case when v_old.photo_path is distinct from v_new.photo_path then v_old.photo_path end
  );
end;
$$;

-- Deletes the student and (via cascade) all of their assessment sessions.
-- Returns the photo path so the app can remove the file from storage.
create or replace function public.portal_admin_delete_student(p_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_photo text;
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;

  delete from public.portal_students
  where id = p_id
  returning photo_path into v_photo;

  if not found then
    raise exception 'Student not found';
  end if;

  return coalesce(v_photo, '');
end;
$$;

revoke all on function public.portal_admin_update_student(uuid, text, date, boolean, int[], text, text, text, boolean, text, boolean) from public;
revoke all on function public.portal_admin_delete_student(uuid) from public;
grant execute on function public.portal_admin_update_student(uuid, text, date, boolean, int[], text, text, text, boolean, text, boolean) to authenticated;
grant execute on function public.portal_admin_delete_student(uuid) to authenticated;

-- Let admins remove photo files from the bucket.
drop policy if exists "Admins can delete student photos" on storage.objects;
create policy "Admins can delete student photos"
on storage.objects for delete
to authenticated
using (bucket_id = 'student-photos' and public.portal_is_admin());
