-- Corrections now use the 15-line Indo-Pak Hafizi mushaf (610 pages).
-- Run after portal_recitation_issues_v28.sql.
-- If any corrections were saved against the earlier 604-page Madani pages,
-- re-mark those huruf: page numbers in paras 29 and 30 no longer match.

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
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%page_no%'
  loop
    execute format('alter table public.portal_recitation_issues drop constraint %I', cname);
  end loop;
end $$;

alter table public.portal_recitation_issues
  add constraint portal_recitation_issues_page_no_check
  check (page_no between 1 and 610);
