-- Count Rak'ahs across every range in the text: "1–8" = 8, "16–20 / 1–5" = 10.
-- Run after portal_student_edit_v24.sql.

create or replace function public.portal_rakah_count(p_range text)
returns int
language plpgsql
immutable
as $$
declare
  total int := 0;
  m text[];
begin
  if coalesce(trim(p_range), '') = '' then
    return 0;
  end if;

  for m in
    select regexp_matches(p_range, '(\d+)\s*[-–—]\s*(\d+)', 'g')
  loop
    total := total + greatest(0, m[2]::int - m[1]::int + 1);
  end loop;

  if total = 0 and p_range ~ '^\s*\d+\s*$' then
    return 1;
  end if;
  return total;
end;
$$;
