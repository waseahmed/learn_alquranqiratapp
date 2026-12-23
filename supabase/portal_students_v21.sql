-- Student self-registration, phone login, and admin approval.
-- Admin email wasim@alquranqiratacademy.com is promoted when that auth user exists.

create table if not exists public.portal_students (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  date_of_birth date not null,
  is_hafiz boolean not null default false,
  completed_paras int[] not null default '{}',
  mobile text not null,
  photo_path text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists portal_students_mobile_idx
  on public.portal_students (mobile);

create or replace function public.portal_normalize_mobile(p_mobile text)
returns text
language sql
immutable
as $$
  select nullif(regexp_replace(coalesce(p_mobile, ''), '\D', '', 'g'), '');
$$;

create or replace function public.portal_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id = auth.uid()
      and (
        p.role = 'admin'
        or lower(u.email) = 'wasim@alquranqiratacademy.com'
      )
  );
$$;

update public.profiles p
set role = 'admin', active = true
from auth.users u
where p.id = u.id
  and lower(u.email) = 'wasim@alquranqiratacademy.com';

create or replace function public.portal_register_student(
  p_full_name text,
  p_date_of_birth date,
  p_is_hafiz boolean,
  p_completed_paras int[],
  p_mobile text,
  p_photo_path text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mobile text;
  v_id uuid;
  v_paras int[];
begin
  v_mobile := public.portal_normalize_mobile(p_mobile);
  if v_mobile is null or length(v_mobile) < 10 or length(v_mobile) > 15 then
    raise exception 'Enter a valid mobile number';
  end if;
  if coalesce(trim(p_full_name), '') = '' then
    raise exception 'Name is required';
  end if;
  if p_date_of_birth is null or p_date_of_birth > current_date then
    raise exception 'Enter a valid date of birth';
  end if;

  if coalesce(p_is_hafiz, false) then
    v_paras := '{}';
  else
    select coalesce(array_agg(n order by n), '{}')
    into v_paras
    from unnest(coalesce(p_completed_paras, '{}')) as n
    where n between 1 and 30;
  end if;

  insert into public.portal_students (
    full_name, date_of_birth, is_hafiz, completed_paras, mobile, photo_path, status
  )
  values (
    trim(p_full_name),
    p_date_of_birth,
    coalesce(p_is_hafiz, false),
    v_paras,
    v_mobile,
    nullif(trim(coalesce(p_photo_path, '')), ''),
    'pending'
  )
  returning id into v_id;

  return v_id;
end;
$$;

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
begin
  v_mobile := public.portal_normalize_mobile(p_mobile);
  if v_mobile is null then
    return jsonb_build_object('students', '[]'::jsonb, 'pending', 0);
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
  where s.mobile = v_mobile and s.status = 'approved';

  select count(*)::int into pending_count
  from public.portal_students s
  where s.mobile = v_mobile and s.status = 'pending';

  return jsonb_build_object(
    'students', approved,
    'pending', pending_count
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
    select jsonb_agg(jsonb_build_object(
      'id', s.id,
      'full_name', s.full_name,
      'date_of_birth', s.date_of_birth,
      'is_hafiz', s.is_hafiz,
      'completed_paras', s.completed_paras,
      'mobile', s.mobile,
      'photo_path', s.photo_path,
      'status', s.status,
      'created_at', s.created_at
    ) order by
      case s.status when 'pending' then 0 when 'approved' then 1 else 2 end,
      s.created_at desc)
    from public.portal_students s
  ), '[]'::jsonb);
end;
$$;

create or replace function public.portal_admin_set_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;
  if p_status not in ('pending', 'approved', 'rejected') then
    raise exception 'Invalid status';
  end if;
  update public.portal_students
  set status = p_status,
      reviewed_at = now()
  where id = p_id;
  if not found then
    raise exception 'Student not found';
  end if;
end;
$$;

revoke all on function public.portal_register_student(text, date, boolean, int[], text, text) from public;
revoke all on function public.portal_phone_lookup(text) from public;
revoke all on function public.portal_admin_list_students() from public;
revoke all on function public.portal_admin_set_status(uuid, text) from public;

grant execute on function public.portal_register_student(text, date, boolean, int[], text, text) to anon, authenticated;
grant execute on function public.portal_phone_lookup(text) to anon, authenticated;
grant execute on function public.portal_admin_list_students() to authenticated;
grant execute on function public.portal_admin_set_status(uuid, text) to authenticated;

insert into storage.buckets (id, name, public)
values ('student-photos', 'student-photos', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read student photos" on storage.objects;
create policy "Public read student photos"
on storage.objects for select
to public
using (bucket_id = 'student-photos');

drop policy if exists "Anyone can upload a registration photo" on storage.objects;
create policy "Anyone can upload a registration photo"
on storage.objects for insert
to anon, authenticated
with check (
  bucket_id = 'student-photos'
  and (storage.foldername(name))[1] = 'registrations'
);
