/** Configurable assessment master data. SQL seed in portal_assessment_v31.sql uses the same ids. */

export const TAJWEED_CATEGORIES = [
  {
    id: 'madd',
    label: 'Madd',
    urdu: 'مد',
    subcategories: [
      { id: 'madd_too_short', label: 'Madd too short', note: 'Hold the madd for the required counts.' },
      { id: 'madd_too_long', label: 'Madd too long', note: 'Shorten the madd to the required counts.' },
      { id: 'madd_tabeei', label: "Madd Tabee'i", note: "Keep Madd Tabee'i for 2 counts." },
      { id: 'madd_muttasil', label: 'Madd Muttasil', note: 'Hold Madd Muttasil for 4 or 5 counts.' },
      { id: 'madd_munfasil', label: 'Madd Munfasil', note: 'Hold Madd Munfasil for 4 or 5 counts across the two words.' },
      { id: 'madd_lazim', label: 'Madd Lazim', note: 'Hold Madd Lazim for 6 counts.' },
      { id: 'madd_aaridh', label: 'Madd Aaridh Lis Sukoon', note: 'At the stop, hold Madd Aaridh for 2, 4 or 6 counts.' },
      { id: 'madd_leen', label: 'Madd Leen', note: 'At the stop, hold Madd Leen for 2, 4 or 6 counts.' },
    ],
  },
  {
    id: 'ghunnah',
    label: 'Ghunnah',
    urdu: 'غنّة',
    subcategories: [
      { id: 'ghunnah_missing', label: 'Missing Ghunnah', note: 'Add the ghunnah and hold it for 2 counts.' },
      { id: 'ghunnah_short', label: 'Insufficient Ghunnah', note: 'Hold the ghunnah for a full 2 counts.' },
      { id: 'ghunnah_long', label: 'Excessive Ghunnah', note: 'Keep the ghunnah to 2 counts.' },
      { id: 'ghunnah_nasal', label: 'Incorrect nasal sound', note: 'Make the nasal sound from the nose, not the mouth.' },
      { id: 'ghunnah_noon', label: 'Noon Mushaddad', note: 'Hold the ghunnah on the mushaddad noon for 2 counts.' },
      { id: 'ghunnah_meem', label: 'Meem Mushaddad', note: 'Hold the ghunnah on the mushaddad meem for 2 counts.' },
    ],
  },
  {
    id: 'qalqalah',
    label: 'Qalqalah',
    urdu: 'قلقلة',
    subcategories: [
      { id: 'qalqalah_missing', label: 'Missing Qalqalah', note: 'Give the saakin qalqalah letter a clear echo.' },
      { id: 'qalqalah_weak', label: 'Weak Qalqalah', note: 'Make the qalqalah stronger, without adding a vowel.' },
      { id: 'qalqalah_excess', label: 'Excessive Qalqalah', note: 'Keep the qalqalah as a light echo.' },
      { id: 'qalqalah_vowel', label: 'Unwanted vowel sound', note: 'Do not add a vowel after the qalqalah letter.' },
    ],
  },
  {
    id: 'makharij',
    label: 'Makharij',
    urdu: 'مخارج',
    subcategories: [
      { id: 'makhraj_point', label: 'Incorrect articulation point', note: 'Pronounce the letter from its correct makhraj.' },
      { id: 'makhraj_substitution', label: 'Letter substitution', note: 'Keep the letter distinct. Do not replace it with a nearby letter.' },
      { id: 'makhraj_unclear', label: 'Unclear pronunciation', note: 'Make the letter clear from its own makhraj.' },
      { id: 'makhraj_tongue', label: 'Incorrect tongue placement', note: 'Place the tongue at the correct point for this letter.' },
      { id: 'makhraj_lips', label: 'Incorrect lip movement', note: 'Shape the lips correctly for this letter.' },
      { id: 'makhraj_throat', label: 'Incorrect throat articulation', note: 'Pronounce the throat letter from the correct part of the throat.' },
    ],
  },
  {
    id: 'sifaat',
    label: 'Sifaat',
    urdu: 'صفات',
    subcategories: [
      { id: 'sifat_hams', label: 'Hams', note: 'Let the breath flow on this letter.' },
      { id: 'sifat_jahr', label: 'Jahr', note: 'Hold the breath on this letter.' },
      { id: 'sifat_shiddah', label: 'Shiddah', note: 'Stop the sound fully on this letter.' },
      { id: 'sifat_rikhwah', label: 'Rikhawah', note: 'Let the sound continue on this letter.' },
      { id: 'sifat_tawassut', label: 'Tawassut', note: 'Keep the sound between strength and softness.' },
      { id: 'sifat_safeer', label: 'Safeer', note: 'Keep the whistling quality of this letter.' },
      { id: 'sifat_takreer', label: 'Takreer', note: 'Do not repeat the vibration of Raa.' },
      { id: 'sifat_tafashshi', label: 'Tafashshi', note: 'Spread the sound of Sheen through the mouth.' },
      { id: 'sifat_istitalah', label: 'Istitalah', note: 'Lengthen the sound of Daad along the tongue.' },
      { id: 'sifat_leen', label: 'Leen', note: 'Keep the soft quality of the leen letter.' },
      { id: 'sifat_inhiraf', label: 'Inhiraf', note: 'Let the sound of Laam or Raa lean as required.' },
    ],
  },
  {
    id: 'tafkheem',
    label: 'Tafkheem & Tarqeeq',
    urdu: 'تفخيم وترقيق',
    subcategories: [
      { id: 'tafkheem_light', label: 'Insufficient heaviness', note: 'Make this letter full and heavy.' },
      { id: 'tafkheem_heavy', label: 'Excessive heaviness', note: 'Lighten this letter. Do not make it heavy.' },
      { id: 'tarqeeq_wrong', label: 'Incorrect light pronunciation', note: 'Pronounce this letter with the correct lightness.' },
      { id: 'raa_wrong', label: 'Incorrect pronunciation of Raa', note: 'Check whether this Raa should be heavy or light.' },
      { id: 'laam_allah', label: 'Incorrect pronunciation of Laam in Lafzullah', note: 'Make the Laam of Allah heavy after fathah or dammah, and light after kasrah.' },
    ],
  },
  {
    id: 'ikhfa',
    label: 'Ikhfa',
    urdu: 'إخفاء',
    subcategories: [
      { id: 'ikhfa_haqiqi', label: 'Ikhfa Haqiqi', note: 'Conceal the noon and hold the ghunnah for 2 counts.' },
      { id: 'ikhfa_shafawi', label: 'Ikhfa Shafawi', note: 'Conceal the meem before baa and hold the ghunnah for 2 counts.' },
      { id: 'ikhfa_conceal', label: 'Incorrect concealment', note: 'Conceal the noon or meem without dropping it or making it clear.' },
      { id: 'ikhfa_nasal', label: 'Incorrect nasal sound', note: 'Keep the nasal sound during the concealment.' },
    ],
  },
  {
    id: 'idgham',
    label: 'Idgham',
    urdu: 'إدغام',
    subcategories: [
      { id: 'idgham_ghunnah', label: 'Idgham with Ghunnah', note: 'Merge the letters and hold the ghunnah for 2 counts.' },
      { id: 'idgham_plain', label: 'Idgham without Ghunnah', note: 'Merge the letters fully, without ghunnah.' },
      { id: 'idgham_shafawi', label: 'Idgham Shafawi', note: 'Merge the meem into the following meem and hold the ghunnah.' },
      { id: 'idgham_merge', label: 'Incorrect merging', note: 'Merge the two letters completely, without leaving the first letter separate.' },
    ],
  },
  {
    id: 'izhar',
    label: 'Izhar',
    urdu: 'إظهار',
    subcategories: [
      { id: 'izhar_halqi', label: 'Izhar Halqi', note: 'Pronounce the noon clearly before the throat letter.' },
      { id: 'izhar_shafawi', label: 'Izhar Shafawi', note: 'Pronounce the meem clearly.' },
      { id: 'izhar_mutlaq', label: 'Izhar Mutlaq', note: 'Keep the noon clear. Do not merge or conceal it.' },
      { id: 'izhar_clear', label: 'Incorrect clear pronunciation', note: 'Make the letter clear, without ghunnah or merging.' },
    ],
  },
  {
    id: 'iqlab',
    label: 'Iqlab',
    urdu: 'إقلاب',
    subcategories: [
      { id: 'iqlab_missing', label: 'Missing Iqlab', note: 'Change the noon or tanween into a concealed meem before baa.' },
      { id: 'iqlab_meem', label: 'Incorrect Meem sound', note: 'Make a light meem sound with the lips closed gently.' },
      { id: 'iqlab_ghunnah', label: 'Incorrect Ghunnah', note: 'Hold the ghunnah of iqlab for 2 counts.' },
    ],
  },
  {
    id: 'harakat',
    label: 'Harakaat & Sukoon',
    urdu: 'حركات وسكون',
    subcategories: [
      { id: 'harakat_fathah', label: 'Incorrect Fathah (Zabar)', note: 'Pronounce the fathah clearly, without stretching it.' },
      { id: 'harakat_kasrah', label: 'Incorrect Kasrah (Zer)', note: 'Pronounce the kasrah clearly, without stretching it.' },
      { id: 'harakat_dammah', label: 'Incorrect Dammah (Pesh)', note: 'Pronounce the dammah clearly, without stretching it.' },
      { id: 'harakat_tanween', label: 'Incorrect Tanween', note: 'Pronounce the tanween as a noon sound.' },
      { id: 'harakat_stretch', label: 'Stretching short vowels', note: 'Keep the short vowel short.' },
      { id: 'harakat_short', label: 'Shortening required vowel sounds', note: 'Give the vowel its full sound.' },
      { id: 'harakat_saakin_vowel', label: 'Adding an unwanted vowel to a Saakin letter', note: 'Keep the saakin letter still. Do not add a vowel.' },
      { id: 'harakat_sukoon', label: 'Incorrect Sukoon', note: 'Hold the sukoon without moving the letter.' },
    ],
  },
  {
    id: 'shaddah',
    label: 'Shaddah',
    urdu: 'شدّة',
    subcategories: [
      { id: 'shaddah_missing', label: 'Missing Shaddah', note: 'Double the letter and hold the shaddah.' },
      { id: 'shaddah_weak', label: 'Insufficient doubling', note: 'Make the doubled letter complete.' },
      { id: 'shaddah_extra', label: 'Unwanted doubling', note: 'Pronounce this letter once. Do not double it.' },
    ],
  },
  {
    id: 'waqf',
    label: 'Waqf-o-Ibtida',
    urdu: 'وقف وابتداء',
    subcategories: [
      { id: 'waqf_stop', label: 'Incorrect stopping', note: 'Stop with the correct ending for this word.' },
      { id: 'waqf_restart', label: 'Incorrect restarting', note: 'Restart from the correct word.' },
      { id: 'waqf_ending', label: 'Incorrect ending pronunciation', note: 'Change the ending correctly when stopping.' },
      { id: 'waqf_pause', label: 'Unnecessary pause', note: 'Continue without pausing here.' },
      { id: 'waqf_place', label: 'Stopping at an inappropriate place', note: 'Do not stop here. Continue to a suitable place.' },
      { id: 'waqf_sign', label: 'Ignoring Waqf signs', note: 'Follow the waqf sign on this word.' },
    ],
  },
  {
    id: 'other',
    label: 'Other Tajweed',
    urdu: 'دیگر',
    subcategories: [{ id: 'other_custom', label: 'Custom correction', note: '', requiresNote: true }],
  },
]

export const RECITATION_CATEGORIES = [
  {
    id: 'hifz',
    label: 'Hifz',
    urdu: 'حفظ',
    subcategories: [
      { id: 'hifz_wrong_word', label: 'Incorrect word', note: 'Correct the word and repeat the ayah.' },
      { id: 'hifz_missing_word', label: 'Missing word', note: 'Include the missing word.' },
      { id: 'hifz_extra_word', label: 'Additional word', note: 'Remove the extra word.' },
      { id: 'hifz_repeated_word', label: 'Repeated word', note: 'Recite the word once, unless the repeat was needed to correct it.' },
      { id: 'hifz_sequence', label: 'Incorrect Ayah sequence', note: 'Continue with the next ayah in order.' },
      { id: 'hifz_prompt', label: 'Required prompting', note: 'Practise this place until you can continue without a prompt.' },
      { id: 'hifz_forgot', label: 'Forgot continuation', note: 'Revise the continuation of this ayah.' },
    ],
  },
  {
    id: 'rawani',
    label: 'Rawani',
    urdu: 'روانی',
    subcategories: [
      { id: 'rawani_hesitation', label: 'Hesitation', note: 'Revise this place until the recitation flows.' },
      { id: 'rawani_interrupt', label: 'Frequent interruptions', note: 'Practise the passage without stopping in the middle.' },
      { id: 'rawani_speed', label: 'Excessive speed', note: 'Slow down so each letter stays clear.' },
      { id: 'rawani_pace', label: 'Inconsistent pace', note: 'Keep a steady pace through the passage.' },
      { id: 'rawani_fluency', label: 'Lack of fluency', note: 'Repeat the passage until it flows smoothly.' },
    ],
  },
  {
    id: 'husn',
    label: 'Husn-e-Saut',
    urdu: 'حسن صوت',
    subcategories: [
      { id: 'husn_modulation', label: 'Voice modulation', note: 'Vary the voice gently, without changing the tajweed.' },
      { id: 'husn_pitch', label: 'Pitch control', note: 'Keep the pitch steady and comfortable.' },
      { id: 'husn_tone', label: 'Inconsistent tone', note: 'Keep the tone even through the ayah.' },
      { id: 'husn_melody', label: 'Recitation melody needs improvement', note: 'Listen to the qari and match the rise and fall of the ayah.' },
    ],
  },
  {
    id: 'breath',
    label: 'Breath Control',
    urdu: 'سانس',
    subcategories: [
      { id: 'breath_short', label: 'Insufficient breath control', note: 'Take a suitable breath and complete the phrase.' },
      { id: 'breath_break', label: 'Unnecessary breath breaks', note: 'Do not break the breath in the middle of this phrase.' },
      { id: 'breath_phrase', label: 'Unable to complete a suitable phrase', note: 'Practise finishing the phrase in one breath.' },
    ],
  },
  {
    id: 'confidence',
    label: 'Confidence',
    urdu: 'اعتماد',
    subcategories: [
      { id: 'confidence_low', label: 'Lack of confidence', note: 'Revise this place until you can recite it steadily.' },
      { id: 'confidence_prompt', label: 'Frequent dependence on prompting', note: 'Practise continuing without waiting for a prompt.' },
      { id: 'confidence_hesitation', label: 'Unnecessary hesitation', note: 'Start the next word without pausing.' },
    ],
  },
]

/** Quick pronunciation suggestions. Matched against the selected base letter. */
export const PRONUNCIATION_HINTS = [
  { id: 'tha_seen', letters: ['ث'], category: 'makharij', subcategory: 'makhraj_substitution', label: 'Thaa (ث) ko Seen (س) padha', note: 'Thaa padhte waqt zubaan ki nok oopar ke daanton se lagayein.' },
  { id: 'saad_seen', letters: ['ص'], category: 'makharij', subcategory: 'makhraj_substitution', label: 'Saad (ص) ko Seen (س) padha', note: 'Saad ko pur (mota) padhein. Seen ki tarah na padhein.' },
  { id: 'qaaf_kaaf', letters: ['ق'], category: 'makharij', subcategory: 'makhraj_substitution', label: 'Qaaf (ق) ko Kaaf (ك) padha', note: 'Qaaf ko zubaan ke peechhe wale hisse se padhein.' },
  { id: 'haa_ha', letters: ['ح'], category: 'makharij', subcategory: 'makhraj_substitution', label: 'Haa (ح) ko Haa (ه) padha', note: 'Haa (ح) ko halaq ke beech se padhein.' },
  { id: 'ain_hamzah', letters: ['ع'], category: 'makharij', subcategory: 'makhraj_substitution', label: 'Ain (ع) ko Hamzah (ء) padha', note: 'Ain ko halaq ke beech se padhein, Hamzah ki tarah na padhein.' },
  { id: 'zaal_zay', letters: ['ذ'], category: 'makharij', subcategory: 'makhraj_substitution', label: 'Dhaal (ذ) ko Zay (ز) padha', note: 'Dhaal padhte waqt zubaan ki nok oopar ke daanton se lagayein.' },
  { id: 'zaa_zay', letters: ['ظ'], category: 'makharij', subcategory: 'makhraj_substitution', label: 'Zaa (ظ) ko Zay (ز) padha', note: 'Zaa ko pur (mota) padhein aur zubaan ki nok oopar ke daanton se lagayein.' },
  { id: 'daad_wrong', letters: ['ض'], category: 'makharij', subcategory: 'makhraj_point', label: 'Daad (ض) ghalat padha', note: 'Daad padhte waqt zubaan ka kinaara oopar ki daarhon se lagayein.' },
  { id: 'taa_ta', letters: ['ط'], category: 'makharij', subcategory: 'makhraj_substitution', label: 'Taa (ط) ko Taa (ت) padha', note: 'Taa (ط) ko pur (mota) padhein. Bareek Taa (ت) ki tarah na padhein.' },
  { id: 'raa_vibrate', letters: ['ر'], category: 'sifaat', subcategory: 'sifat_takreer', label: 'Raa (ر) mein zyada takraar', note: 'Raa mein zubaan ko sirf ek halka jhatka dein. Baar baar na dohraayein.' },
  { id: 'hams_taa_kaaf', letters: ['ت', 'ك'], category: 'sifaat', subcategory: 'sifat_hams', label: 'Saakin Taa ya Kaaf par Hams nahi kiya', note: 'Jab Taa ya Kaaf saakin ho to saans jaari rakhein.' },
]

const LEGACY_LABELS = {
  madd: 'Madd',
  ghunnah: 'Ghunnah',
  qalqalah: 'Qalqalah',
  ikhfa: 'Ikhfa',
  waqf: 'Waqf-o-Ibtida',
  other: 'Other tajweed',
}

export function allCategories(type) {
  if (type === 'recitation') return RECITATION_CATEGORIES
  if (type === 'tajweed') return TAJWEED_CATEGORIES
  return [...TAJWEED_CATEGORIES, ...RECITATION_CATEGORIES]
}

export function findCategory(id) {
  return allCategories().find((category) => category.id === id) || null
}

export function findSubcategory(categoryId, subcategoryId) {
  return findCategory(categoryId)?.subcategories.find((item) => item.id === subcategoryId) || null
}

export function categoryLabel(id) {
  return findCategory(id)?.label || LEGACY_LABELS[id] || id
}

export function issueEntryLabel(entry) {
  if (!entry) return ''
  if (entry.subcategory) {
    const sub = findSubcategory(entry.category, entry.subcategory)
    if (sub) return sub.label
  }
  return entry.label || categoryLabel(entry.category)
}
