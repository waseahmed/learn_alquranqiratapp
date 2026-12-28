-- Tajweed and recitation assessment. Run after portal_issue_dates_v30.sql.
-- Existing corrections stay readable. open becomes pending, corrected becomes practised.

create table if not exists public.portal_assessment_categories (
  id text primary key,
  assessment_type text not null check (assessment_type in ('tajweed', 'recitation')),
  label text not null,
  label_ar text,
  sort_order int not null default 0,
  active boolean not null default true
);

create table if not exists public.portal_assessment_subcategories (
  id text primary key,
  category_id text not null references public.portal_assessment_categories (id),
  label text not null,
  note_hint text,
  requires_note boolean not null default false,
  sort_order int not null default 0,
  active boolean not null default true
);

create table if not exists public.portal_pronunciation_hints (
  id text primary key,
  category_id text not null references public.portal_assessment_categories (id),
  subcategory_id text references public.portal_assessment_subcategories (id),
  letters text[] not null default '{}',
  label text not null,
  note_hint text,
  sort_order int not null default 0,
  active boolean not null default true
);

alter table public.portal_assessment_categories enable row level security;
alter table public.portal_assessment_subcategories enable row level security;
alter table public.portal_pronunciation_hints enable row level security;

insert into public.portal_assessment_categories (id, assessment_type, label, label_ar, sort_order) values
  ('madd', 'tajweed', 'Madd', 'مد', 1),
  ('ghunnah', 'tajweed', 'Ghunnah', 'غنّة', 2),
  ('qalqalah', 'tajweed', 'Qalqalah', 'قلقلة', 3),
  ('makharij', 'tajweed', 'Makharij', 'مخارج', 4),
  ('sifaat', 'tajweed', 'Sifaat', 'صفات', 5),
  ('tafkheem', 'tajweed', 'Tafkheem & Tarqeeq', 'تفخيم وترقيق', 6),
  ('ikhfa', 'tajweed', 'Ikhfa', 'إخفاء', 7),
  ('idgham', 'tajweed', 'Idgham', 'إدغام', 8),
  ('izhar', 'tajweed', 'Izhar', 'إظهار', 9),
  ('iqlab', 'tajweed', 'Iqlab', 'إقلاب', 10),
  ('harakat', 'tajweed', 'Harakaat & Sukoon', 'حركات وسكون', 11),
  ('shaddah', 'tajweed', 'Shaddah', 'شدّة', 12),
  ('waqf', 'tajweed', 'Waqf-o-Ibtida', 'وقف وابتداء', 13),
  ('other', 'tajweed', 'Other Tajweed', 'دیگر', 14),
  ('hifz', 'recitation', 'Hifz', 'حفظ', 15),
  ('rawani', 'recitation', 'Rawani', 'روانی', 16),
  ('husn', 'recitation', 'Husn-e-Saut', 'حسن صوت', 17),
  ('breath', 'recitation', 'Breath Control', 'سانس', 18),
  ('confidence', 'recitation', 'Confidence', 'اعتماد', 19)
on conflict (id) do update
  set label = excluded.label,
      label_ar = excluded.label_ar,
      sort_order = excluded.sort_order,
      assessment_type = excluded.assessment_type;

insert into public.portal_assessment_subcategories (id, category_id, label, note_hint, requires_note, sort_order) values
  ('madd_too_short', 'madd', 'Madd too short', 'Hold the madd for the required counts.', false, 1),
  ('madd_too_long', 'madd', 'Madd too long', 'Shorten the madd to the required counts.', false, 2),
  ('madd_tabeei', 'madd', 'Madd Tabee''i', 'Keep Madd Tabee''i for 2 counts.', false, 3),
  ('madd_muttasil', 'madd', 'Madd Muttasil', 'Hold Madd Muttasil for 4 or 5 counts.', false, 4),
  ('madd_munfasil', 'madd', 'Madd Munfasil', 'Hold Madd Munfasil for 4 or 5 counts across the two words.', false, 5),
  ('madd_lazim', 'madd', 'Madd Lazim', 'Hold Madd Lazim for 6 counts.', false, 6),
  ('madd_aaridh', 'madd', 'Madd Aaridh Lis Sukoon', 'At the stop, hold Madd Aaridh for 2, 4 or 6 counts.', false, 7),
  ('madd_leen', 'madd', 'Madd Leen', 'At the stop, hold Madd Leen for 2, 4 or 6 counts.', false, 8),
  ('ghunnah_missing', 'ghunnah', 'Missing Ghunnah', 'Add the ghunnah and hold it for 2 counts.', false, 1),
  ('ghunnah_short', 'ghunnah', 'Insufficient Ghunnah', 'Hold the ghunnah for a full 2 counts.', false, 2),
  ('ghunnah_long', 'ghunnah', 'Excessive Ghunnah', 'Keep the ghunnah to 2 counts.', false, 3),
  ('ghunnah_nasal', 'ghunnah', 'Incorrect nasal sound', 'Make the nasal sound from the nose, not the mouth.', false, 4),
  ('ghunnah_noon', 'ghunnah', 'Noon Mushaddad', 'Hold the ghunnah on the mushaddad noon for 2 counts.', false, 5),
  ('ghunnah_meem', 'ghunnah', 'Meem Mushaddad', 'Hold the ghunnah on the mushaddad meem for 2 counts.', false, 6),
  ('qalqalah_missing', 'qalqalah', 'Missing Qalqalah', 'Give the saakin qalqalah letter a clear echo.', false, 1),
  ('qalqalah_weak', 'qalqalah', 'Weak Qalqalah', 'Make the qalqalah stronger, without adding a vowel.', false, 2),
  ('qalqalah_excess', 'qalqalah', 'Excessive Qalqalah', 'Keep the qalqalah as a light echo.', false, 3),
  ('qalqalah_vowel', 'qalqalah', 'Unwanted vowel sound', 'Do not add a vowel after the qalqalah letter.', false, 4),
  ('makhraj_point', 'makharij', 'Incorrect articulation point', 'Pronounce the letter from its correct makhraj.', false, 1),
  ('makhraj_substitution', 'makharij', 'Letter substitution', 'Keep the letter distinct. Do not replace it with a nearby letter.', false, 2),
  ('makhraj_unclear', 'makharij', 'Unclear pronunciation', 'Make the letter clear from its own makhraj.', false, 3),
  ('makhraj_tongue', 'makharij', 'Incorrect tongue placement', 'Place the tongue at the correct point for this letter.', false, 4),
  ('makhraj_lips', 'makharij', 'Incorrect lip movement', 'Shape the lips correctly for this letter.', false, 5),
  ('makhraj_throat', 'makharij', 'Incorrect throat articulation', 'Pronounce the throat letter from the correct part of the throat.', false, 6),
  ('sifat_hams', 'sifaat', 'Hams', 'Let the breath flow on this letter.', false, 1),
  ('sifat_jahr', 'sifaat', 'Jahr', 'Hold the breath on this letter.', false, 2),
  ('sifat_shiddah', 'sifaat', 'Shiddah', 'Stop the sound fully on this letter.', false, 3),
  ('sifat_rikhwah', 'sifaat', 'Rikhawah', 'Let the sound continue on this letter.', false, 4),
  ('sifat_tawassut', 'sifaat', 'Tawassut', 'Keep the sound between strength and softness.', false, 5),
  ('sifat_safeer', 'sifaat', 'Safeer', 'Keep the whistling quality of this letter.', false, 6),
  ('sifat_takreer', 'sifaat', 'Takreer', 'Do not repeat the vibration of Raa.', false, 7),
  ('sifat_tafashshi', 'sifaat', 'Tafashshi', 'Spread the sound of Sheen through the mouth.', false, 8),
  ('sifat_istitalah', 'sifaat', 'Istitalah', 'Lengthen the sound of Daad along the tongue.', false, 9),
  ('sifat_leen', 'sifaat', 'Leen', 'Keep the soft quality of the leen letter.', false, 10),
  ('sifat_inhiraf', 'sifaat', 'Inhiraf', 'Let the sound of Laam or Raa lean as required.', false, 11),
  ('tafkheem_light', 'tafkheem', 'Insufficient heaviness', 'Make this letter full and heavy.', false, 1),
  ('tafkheem_heavy', 'tafkheem', 'Excessive heaviness', 'Lighten this letter. Do not make it heavy.', false, 2),
  ('tarqeeq_wrong', 'tafkheem', 'Incorrect light pronunciation', 'Pronounce this letter with the correct lightness.', false, 3),
  ('raa_wrong', 'tafkheem', 'Incorrect pronunciation of Raa', 'Check whether this Raa should be heavy or light.', false, 4),
  ('laam_allah', 'tafkheem', 'Incorrect pronunciation of Laam in Lafzullah', 'Make the Laam of Allah heavy after fathah or dammah, and light after kasrah.', false, 5),
  ('ikhfa_haqiqi', 'ikhfa', 'Ikhfa Haqiqi', 'Conceal the noon and hold the ghunnah for 2 counts.', false, 1),
  ('ikhfa_shafawi', 'ikhfa', 'Ikhfa Shafawi', 'Conceal the meem before baa and hold the ghunnah for 2 counts.', false, 2),
  ('ikhfa_conceal', 'ikhfa', 'Incorrect concealment', 'Conceal the noon or meem without dropping it or making it clear.', false, 3),
  ('ikhfa_nasal', 'ikhfa', 'Incorrect nasal sound', 'Keep the nasal sound during the concealment.', false, 4),
  ('idgham_ghunnah', 'idgham', 'Idgham with Ghunnah', 'Merge the letters and hold the ghunnah for 2 counts.', false, 1),
  ('idgham_plain', 'idgham', 'Idgham without Ghunnah', 'Merge the letters fully, without ghunnah.', false, 2),
  ('idgham_shafawi', 'idgham', 'Idgham Shafawi', 'Merge the meem into the following meem and hold the ghunnah.', false, 3),
  ('idgham_merge', 'idgham', 'Incorrect merging', 'Merge the two letters completely, without leaving the first letter separate.', false, 4),
  ('izhar_halqi', 'izhar', 'Izhar Halqi', 'Pronounce the noon clearly before the throat letter.', false, 1),
  ('izhar_shafawi', 'izhar', 'Izhar Shafawi', 'Pronounce the meem clearly.', false, 2),
  ('izhar_mutlaq', 'izhar', 'Izhar Mutlaq', 'Keep the noon clear. Do not merge or conceal it.', false, 3),
  ('izhar_clear', 'izhar', 'Incorrect clear pronunciation', 'Make the letter clear, without ghunnah or merging.', false, 4),
  ('iqlab_missing', 'iqlab', 'Missing Iqlab', 'Change the noon or tanween into a concealed meem before baa.', false, 1),
  ('iqlab_meem', 'iqlab', 'Incorrect Meem sound', 'Make a light meem sound with the lips closed gently.', false, 2),
  ('iqlab_ghunnah', 'iqlab', 'Incorrect Ghunnah', 'Hold the ghunnah of iqlab for 2 counts.', false, 3),
  ('harakat_fathah', 'harakat', 'Incorrect Fathah (Zabar)', 'Pronounce the fathah clearly, without stretching it.', false, 1),
  ('harakat_kasrah', 'harakat', 'Incorrect Kasrah (Zer)', 'Pronounce the kasrah clearly, without stretching it.', false, 2),
  ('harakat_dammah', 'harakat', 'Incorrect Dammah (Pesh)', 'Pronounce the dammah clearly, without stretching it.', false, 3),
  ('harakat_tanween', 'harakat', 'Incorrect Tanween', 'Pronounce the tanween as a noon sound.', false, 4),
  ('harakat_stretch', 'harakat', 'Stretching short vowels', 'Keep the short vowel short.', false, 5),
  ('harakat_short', 'harakat', 'Shortening required vowel sounds', 'Give the vowel its full sound.', false, 6),
  ('harakat_saakin_vowel', 'harakat', 'Adding an unwanted vowel to a Saakin letter', 'Keep the saakin letter still. Do not add a vowel.', false, 7),
  ('harakat_sukoon', 'harakat', 'Incorrect Sukoon', 'Hold the sukoon without moving the letter.', false, 8),
  ('shaddah_missing', 'shaddah', 'Missing Shaddah', 'Double the letter and hold the shaddah.', false, 1),
  ('shaddah_weak', 'shaddah', 'Insufficient doubling', 'Make the doubled letter complete.', false, 2),
  ('shaddah_extra', 'shaddah', 'Unwanted doubling', 'Pronounce this letter once. Do not double it.', false, 3),
  ('waqf_stop', 'waqf', 'Incorrect stopping', 'Stop with the correct ending for this word.', false, 1),
  ('waqf_restart', 'waqf', 'Incorrect restarting', 'Restart from the correct word.', false, 2),
  ('waqf_ending', 'waqf', 'Incorrect ending pronunciation', 'Change the ending correctly when stopping.', false, 3),
  ('waqf_pause', 'waqf', 'Unnecessary pause', 'Continue without pausing here.', false, 4),
  ('waqf_place', 'waqf', 'Stopping at an inappropriate place', 'Do not stop here. Continue to a suitable place.', false, 5),
  ('waqf_sign', 'waqf', 'Ignoring Waqf signs', 'Follow the waqf sign on this word.', false, 6),
  ('other_custom', 'other', 'Custom correction', '', true, 1),
  ('hifz_wrong_word', 'hifz', 'Incorrect word', 'Correct the word and repeat the ayah.', false, 1),
  ('hifz_missing_word', 'hifz', 'Missing word', 'Include the missing word.', false, 2),
  ('hifz_extra_word', 'hifz', 'Additional word', 'Remove the extra word.', false, 3),
  ('hifz_repeated_word', 'hifz', 'Repeated word', 'Recite the word once, unless the repeat was needed to correct it.', false, 4),
  ('hifz_sequence', 'hifz', 'Incorrect Ayah sequence', 'Continue with the next ayah in order.', false, 5),
  ('hifz_prompt', 'hifz', 'Required prompting', 'Practise this place until you can continue without a prompt.', false, 6),
  ('hifz_forgot', 'hifz', 'Forgot continuation', 'Revise the continuation of this ayah.', false, 7),
  ('rawani_hesitation', 'rawani', 'Hesitation', 'Revise this place until the recitation flows.', false, 1),
  ('rawani_interrupt', 'rawani', 'Frequent interruptions', 'Practise the passage without stopping in the middle.', false, 2),
  ('rawani_speed', 'rawani', 'Excessive speed', 'Slow down so each letter stays clear.', false, 3),
  ('rawani_pace', 'rawani', 'Inconsistent pace', 'Keep a steady pace through the passage.', false, 4),
  ('rawani_fluency', 'rawani', 'Lack of fluency', 'Repeat the passage until it flows smoothly.', false, 5),
  ('husn_modulation', 'husn', 'Voice modulation', 'Vary the voice gently, without changing the tajweed.', false, 1),
  ('husn_pitch', 'husn', 'Pitch control', 'Keep the pitch steady and comfortable.', false, 2),
  ('husn_tone', 'husn', 'Inconsistent tone', 'Keep the tone even through the ayah.', false, 3),
  ('husn_melody', 'husn', 'Recitation melody needs improvement', 'Listen to the qari and match the rise and fall of the ayah.', false, 4),
  ('breath_short', 'breath', 'Insufficient breath control', 'Take a suitable breath and complete the phrase.', false, 1),
  ('breath_break', 'breath', 'Unnecessary breath breaks', 'Do not break the breath in the middle of this phrase.', false, 2),
  ('breath_phrase', 'breath', 'Unable to complete a suitable phrase', 'Practise finishing the phrase in one breath.', false, 3),
  ('confidence_low', 'confidence', 'Lack of confidence', 'Revise this place until you can recite it steadily.', false, 1),
  ('confidence_prompt', 'confidence', 'Frequent dependence on prompting', 'Practise continuing without waiting for a prompt.', false, 2),
  ('confidence_hesitation', 'confidence', 'Unnecessary hesitation', 'Start the next word without pausing.', false, 3)
on conflict (id) do update
  set label = excluded.label,
      note_hint = excluded.note_hint,
      requires_note = excluded.requires_note,
      category_id = excluded.category_id,
      sort_order = excluded.sort_order;

insert into public.portal_pronunciation_hints (id, category_id, subcategory_id, letters, label, note_hint, sort_order) values
  ('tha_seen', 'makharij', 'makhraj_substitution', array['ث'], 'Thaa (ث) pronounced as Seen (س)', 'Pronounce Thaa with the tongue tip touching the upper teeth.', 1),
  ('saad_seen', 'makharij', 'makhraj_substitution', array['ص'], 'Saad (ص) pronounced as Seen (س)', 'Keep Saad heavy. Do not pronounce it as Seen.', 2),
  ('qaaf_kaaf', 'makharij', 'makhraj_substitution', array['ق'], 'Qaaf (ق) pronounced as Kaaf (ك)', 'Pronounce Qaaf from the back of the tongue.', 3),
  ('haa_ha', 'makharij', 'makhraj_substitution', array['ح'], 'Haa (ح) pronounced as Haa (ه)', 'Pronounce Haa from the middle of the throat.', 4),
  ('ain_hamzah', 'makharij', 'makhraj_substitution', array['ع'], 'Ain (ع) pronounced as Hamzah (ء)', 'Pronounce Ain from the middle of the throat, not as Hamzah.', 5),
  ('zaal_zay', 'makharij', 'makhraj_substitution', array['ذ'], 'Dhaal (ذ) pronounced as Zay (ز)', 'Pronounce Dhaal with the tongue tip at the upper teeth.', 6),
  ('zaa_zay', 'makharij', 'makhraj_substitution', array['ظ'], 'Zaa (ظ) pronounced as Zay (ز)', 'Keep Zaa heavy, with the tongue tip at the upper teeth.', 7),
  ('daad_wrong', 'makharij', 'makhraj_point', array['ض'], 'Daad (ض) pronounced incorrectly', 'Pronounce Daad from the side of the tongue against the upper molars.', 8),
  ('taa_ta', 'makharij', 'makhraj_substitution', array['ط'], 'Taa (ط) pronounced as Taa (ت)', 'Keep Taa heavy. Do not pronounce it as the light Taa.', 9),
  ('raa_vibrate', 'sifaat', 'sifat_takreer', array['ر'], 'Excessive vibration of Raa (ر)', 'Give Raa one light tap. Do not repeat the vibration.', 10),
  ('hams_taa_kaaf', 'sifaat', 'sifat_hams', array['ت', 'ك'], 'Missing Hams on Saakin Taa or Kaaf', 'When Taa or Kaaf is saakin, let the breath flow.', 11)
on conflict (id) do update
  set label = excluded.label,
      note_hint = excluded.note_hint,
      letters = excluded.letters;

alter table public.portal_recitation_issues
  add column if not exists assessment_type text not null default 'tajweed',
  add column if not exists scope text not null default 'harf',
  add column if not exists letter_end smallint,
  add column if not exists word_end smallint,
  add column if not exists original_text text,
  add column if not exists issues jsonb not null default '[]'::jsonb,
  add column if not exists mentor_id uuid,
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by uuid;

update public.portal_recitation_issues
set original_text = coalesce(original_text, word_text),
    mentor_id = coalesce(mentor_id, created_by),
    letter_end = coalesce(letter_end, letter_index),
    word_end = coalesce(word_end, word_pos),
    issues = case
      when issues = '[]'::jsonb then coalesce((
        select jsonb_agg(jsonb_build_object('type', 'tajweed', 'category', t, 'subcategory', null))
        from unnest(issue_types) t
      ), '[]'::jsonb)
      else issues
    end;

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
      and con.contype in ('c', 'u')
  loop
    execute format('alter table public.portal_recitation_issues drop constraint %I', cname);
  end loop;
end $$;

alter table public.portal_recitation_issues
  add constraint portal_recitation_issues_surah_no_check check (surah_no between 0 and 114),
  add constraint portal_recitation_issues_ayah_no_check check (ayah_no >= 0),
  add constraint portal_recitation_issues_word_pos_check check (word_pos >= 0),
  add constraint portal_recitation_issues_letter_index_check check (letter_index >= -1),
  add constraint portal_recitation_issues_page_no_check check (page_no between 1 and 610),
  add constraint portal_recitation_issues_juz_no_check check (juz_no between 1 and 30),
  add constraint portal_recitation_issues_scope_check check (scope in ('harf', 'word', 'ayah', 'session')),
  add constraint portal_recitation_issues_type_check check (assessment_type in ('tajweed', 'recitation')),
  add constraint portal_recitation_issues_status_check check (status in ('pending', 'practised', 'verified', 'open', 'corrected')),
  add constraint portal_recitation_issues_target_day_key
    unique (student_id, session_date, surah_no, ayah_no, word_pos, letter_index, scope);

update public.portal_recitation_issues set status = 'pending' where status = 'open';
update public.portal_recitation_issues set status = 'practised' where status = 'corrected';

create or replace function public.portal_issue_status(p_status text)
returns text
language sql
immutable
as $$
  select case
    when p_status in ('verified') then 'verified'
    when p_status in ('practised', 'corrected') then 'practised'
    else 'pending'
  end;
$$;

create or replace function public.portal_issue_json(i public.portal_recitation_issues)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'id', i.id,
    'student_id', i.student_id,
    'mentor_id', coalesce(i.mentor_id, i.created_by),
    'juz_no', i.juz_no,
    'page_no', i.page_no,
    'surah_no', i.surah_no,
    'ayah_no', i.ayah_no,
    'word_pos', i.word_pos,
    'word_end', coalesce(i.word_end, i.word_pos),
    'letter_index', i.letter_index,
    'letter_end', coalesce(i.letter_end, i.letter_index),
    'letter_text', i.letter_text,
    'word_text', i.word_text,
    'original_text', coalesce(i.original_text, i.word_text),
    'issue_types', to_jsonb(i.issue_types),
    'issues', coalesce(i.issues, '[]'::jsonb),
    'assessment_type', coalesce(i.assessment_type, 'tajweed'),
    'scope', coalesce(i.scope, 'harf'),
    'note', i.note,
    'status', public.portal_issue_status(i.status),
    'session_date', i.session_date,
    'created_at', i.created_at,
    'updated_at', i.updated_at,
    'verified_at', i.verified_at
  );
$$;

create or replace function public.portal_assessment_catalog()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'assessment_type', c.assessment_type,
        'label', c.label,
        'label_ar', c.label_ar
      ) order by c.sort_order)
      from public.portal_assessment_categories c
      where c.active
    ), '[]'::jsonb),
    'subcategories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'category_id', s.category_id,
        'label', s.label,
        'note_hint', s.note_hint,
        'requires_note', s.requires_note
      ) order by s.category_id, s.sort_order)
      from public.portal_assessment_subcategories s
      where s.active
    ), '[]'::jsonb),
    'hints', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', h.id,
        'category_id', h.category_id,
        'subcategory_id', h.subcategory_id,
        'letters', to_jsonb(h.letters),
        'label', h.label,
        'note_hint', h.note_hint
      ) order by h.sort_order)
      from public.portal_pronunciation_hints h
      where h.active
    ), '[]'::jsonb)
  );
$$;

drop function if exists public.portal_admin_save_issue(uuid, int, int, int, int, int, int, text, text, text[], text, date);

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
  v_needs_note boolean := false;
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
      if exists (
        select 1 from public.portal_assessment_subcategories
        where id = v_item->>'subcategory' and requires_note
      ) then
        v_needs_note := true;
      end if;
    elsif coalesce(v_item->>'category', '') not in ('madd', 'ghunnah', 'qalqalah', 'ikhfa', 'waqf', 'other') then
      raise exception 'Unknown assessment issue';
    end if;
  end loop;

  select coalesce(array_agg(distinct value->>'category'), '{}')
    into v_types
  from jsonb_array_elements(v_issues);

  if coalesce(array_length(v_types, 1), 0) = 0 and v_note is null then
    raise exception 'Choose an issue or write a note';
  end if;
  if v_needs_note and v_note is null then
    raise exception 'Write a note for the custom correction';
  end if;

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

create or replace function public.portal_admin_set_issue_status(p_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.portal_recitation_issues;
  v_status text := public.portal_issue_status(p_status);
begin
  if not public.portal_is_admin() then
    raise exception 'Admin access required';
  end if;
  if p_status not in ('pending', 'practised', 'verified', 'open', 'corrected') then
    raise exception 'Invalid status';
  end if;
  if v_status = 'verified' and not exists (
    select 1 from public.portal_recitation_issues
    where id = p_id and public.portal_issue_status(status) = 'practised'
  ) then
    raise exception 'Verify a correction after the student has practised it';
  end if;

  update public.portal_recitation_issues
  set status = v_status,
      verified_at = case when v_status = 'verified' then now() else null end,
      verified_by = case when v_status = 'verified' then auth.uid() else null end,
      updated_at = now()
  where id = p_id
  returning * into v_row;

  if not found then
    raise exception 'Correction not found';
  end if;
  return public.portal_issue_json(v_row);
end;
$$;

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
  set status = case when p_corrected then 'practised' else 'pending' end,
      updated_at = now()
  where id = p_id
    and student_id = p_student_id
    and public.portal_issue_status(status) <> 'verified'
  returning * into v_row;

  if not found then
    raise exception 'Correction not found';
  end if;
  return public.portal_issue_json(v_row);
end;
$$;

revoke all on function public.portal_assessment_catalog() from public;
revoke all on function public.portal_admin_save_issue(uuid, int, int, int, int, int, int, text, text, text[], text, date, text, text, int, int, text, jsonb) from public;
revoke all on function public.portal_admin_set_issue_status(uuid, text) from public;
revoke all on function public.portal_student_mark_issue(uuid, text, uuid, boolean) from public;

grant execute on function public.portal_assessment_catalog() to anon, authenticated;
grant execute on function public.portal_admin_save_issue(uuid, int, int, int, int, int, int, text, text, text[], text, date, text, text, int, int, text, jsonb) to authenticated;
grant execute on function public.portal_admin_set_issue_status(uuid, text) to authenticated;
grant execute on function public.portal_student_mark_issue(uuid, text, uuid, boolean) to anon, authenticated;
