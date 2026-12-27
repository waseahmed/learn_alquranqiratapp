// 15-line Indo-Pak Hafizi mushaf (610 pages), the layout used for Hifz and Taraweeh.
// Page N of a para is the Nth page of that para. Starts verified against the Quran.com IndoPak 15-line mushaf.
export const JUZ_START_PAGE = [
  1, 22, 42, 62, 82, 102, 122, 142, 162, 182, 202, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402,
  422, 442, 462, 482, 502, 522, 542, 562, 586,
]

export const MUSHAF_PAGES = 610

// Names used for each para in Indo-Pak madrasas.
export const PARA_NAMES = [
  'Alif Lam Meem',
  'Sayaqool',
  'Tilkal Rusull',
  'Lan Tanaloo',
  'Wal Mohsanat',
  'La Yuhibbullah',
  'Wa Iza Samiu',
  'Wa Lau Annana',
  'Qalal Malao',
  "Wa A'lamu",
  "Yatazeroon",
  'Wa Mamin Daabbah',
  'Wa Ma Ubarriyu',
  'Rubama',
  'Subhanallazi',
  'Qal Alam',
  'Iqtaraba Lin-Nas',
  'Qadd Aflaha',
  'Wa Qalallazina',
  "A'man Khalaq",
  'Utlu Ma Oohiya',
  'Wa Manyaqnut',
  'Wa Mali',
  'Faman Azlam',
  'Ilayhi Yuradd',
  "Ha'a Meem",
  'Qala Fama Khatbukum',
  'Qadd Sami Allah',
  'Tabarakallazi',
  'Amma Yatasa’aloon',
]

export function paraName(n) {
  return PARA_NAMES[n - 1] || ''
}

export function paraLabel(n) {
  const name = paraName(n)
  return name ? `Para ${n} · ${name}` : `Para ${n}`
}

export const PARA_NAMES_AR = [
  'الٓمّٓ',
  'سَيَقُوْلُ',
  'تِلْكَ الرُّسُلُ',
  'لَنْ تَنَالُوا',
  'وَالْمُحْصَنٰتُ',
  'لَا يُحِبُّ اللّٰهُ',
  'وَاِذَا سَمِعُوْا',
  'وَلَوْ اَنَّنَا',
  'قَالَ الْمَلَاُ',
  'وَاعْلَمُوْا',
  'يَعْتَذِرُوْنَ',
  'وَمَا مِنْ دَآبَّةٍ',
  'وَمَاۤ اُبَرِّئُ',
  'رُبَمَا',
  'سُبْحٰنَ الَّذِيْ',
  'قَالَ اَلَمْ',
  'اِقْتَرَبَ',
  'قَدْ اَفْلَحَ',
  'وَقَالَ الَّذِيْنَ',
  'اَمَّنْ خَلَقَ',
  'اُتْلُ مَاۤ اُوْحِيَ',
  'وَمَنْ يَّقْنُتْ',
  'وَمَا لِيَ',
  'فَمَنْ اَظْلَمُ',
  'اِلَيْهِ يُرَدُّ',
  'حٰمٓ',
  'قَالَ فَمَا خَطْبُكُمْ',
  'قَدْ سَمِعَ اللّٰهُ',
  'تَبٰرَكَ الَّذِيْ',
  'عَمَّ يَتَسَآءَلُوْنَ',
]

export function paraNameAr(n) {
  return PARA_NAMES_AR[n - 1] || ''
}

export function toArabicDigits(value) {
  return String(value).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])
}

export function juzPageRange(juz) {
  const start = JUZ_START_PAGE[juz - 1]
  const end = juz >= 30 ? MUSHAF_PAGES : JUZ_START_PAGE[juz] - 1
  return { start, end, count: end - start + 1 }
}

export function pageOfJuz(juz, pageInJuz) {
  const { start, count } = juzPageRange(juz)
  if (pageInJuz < 1 || pageInJuz > count) return null
  return start + pageInJuz - 1
}

export function juzOfPage(page) {
  for (let j = 30; j >= 1; j -= 1) {
    if (page >= JUZ_START_PAGE[j - 1]) return j
  }
  return 1
}

export function pageInJuz(page) {
  return page - JUZ_START_PAGE[juzOfPage(page) - 1] + 1
}

export const SURAH_NAMES = [
  'Al-Fatihah', 'Al-Baqarah', "Ali 'Imran", 'An-Nisa', "Al-Ma'idah", "Al-An'am", "Al-A'raf",
  'Al-Anfal', 'At-Tawbah', 'Yunus', 'Hud', 'Yusuf', "Ar-Ra'd", 'Ibrahim', 'Al-Hijr', 'An-Nahl',
  'Al-Isra', 'Al-Kahf', 'Maryam', 'Taha', 'Al-Anbiya', 'Al-Hajj', "Al-Mu'minun", 'An-Nur',
  'Al-Furqan', "Ash-Shu'ara", 'An-Naml', 'Al-Qasas', "Al-'Ankabut", 'Ar-Rum', 'Luqman', 'As-Sajdah',
  'Al-Ahzab', 'Saba', 'Fatir', 'Ya-Sin', 'As-Saffat', 'Sad', 'Az-Zumar', 'Ghafir', 'Fussilat',
  'Ash-Shura', 'Az-Zukhruf', 'Ad-Dukhan', 'Al-Jathiyah', 'Al-Ahqaf', 'Muhammad', 'Al-Fath',
  'Al-Hujurat', 'Qaf', 'Adh-Dhariyat', 'At-Tur', 'An-Najm', 'Al-Qamar', 'Ar-Rahman', "Al-Waqi'ah",
  'Al-Hadid', 'Al-Mujadila', 'Al-Hashr', 'Al-Mumtahanah', 'As-Saff', "Al-Jumu'ah", 'Al-Munafiqun',
  'At-Taghabun', 'At-Talaq', 'At-Tahrim', 'Al-Mulk', 'Al-Qalam', 'Al-Haqqah', "Al-Ma'arij", 'Nuh',
  'Al-Jinn', 'Al-Muzzammil', 'Al-Muddaththir', 'Al-Qiyamah', 'Al-Insan', 'Al-Mursalat', 'An-Naba',
  "An-Nazi'at", "'Abasa", 'At-Takwir', 'Al-Infitar', 'Al-Mutaffifin', 'Al-Inshiqaq', 'Al-Buruj',
  'At-Tariq', "Al-A'la", 'Al-Ghashiyah', 'Al-Fajr', 'Al-Balad', 'Ash-Shams', 'Al-Layl', 'Ad-Duha',
  'Ash-Sharh', 'At-Tin', "Al-'Alaq", 'Al-Qadr', 'Al-Bayyinah', 'Az-Zalzalah', "Al-'Adiyat",
  "Al-Qari'ah", 'At-Takathur', "Al-'Asr", 'Al-Humazah', 'Al-Fil', 'Quraysh', "Al-Ma'un", 'Al-Kawthar',
  'Al-Kafirun', 'An-Nasr', 'Al-Masad', 'Al-Ikhlas', 'Al-Falaq', 'An-Nas',
]

export function surahName(n) {
  return SURAH_NAMES[n - 1] || `Surah ${n}`
}

const SURAH_NAMES_AR = [
  'الفاتحة', 'البقرة', 'آل عمران', 'النساء', 'المائدة', 'الأنعام', 'الأعراف', 'الأنفال', 'التوبة',
  'يونس', 'هود', 'يوسف', 'الرعد', 'إبراهيم', 'الحجر', 'النحل', 'الإسراء', 'الكهف', 'مريم', 'طه',
  'الأنبياء', 'الحج', 'المؤمنون', 'النور', 'الفرقان', 'الشعراء', 'النمل', 'القصص', 'العنكبوت', 'الروم',
  'لقمان', 'السجدة', 'الأحزاب', 'سبأ', 'فاطر', 'يس', 'الصافات', 'ص', 'الزمر', 'غافر', 'فصلت',
  'الشورى', 'الزخرف', 'الدخان', 'الجاثية', 'الأحقاف', 'محمد', 'الفتح', 'الحجرات', 'ق', 'الذاريات',
  'الطور', 'النجم', 'القمر', 'الرحمن', 'الواقعة', 'الحديد', 'المجادلة', 'الحشر', 'الممتحنة', 'الصف',
  'الجمعة', 'المنافقون', 'التغابن', 'الطلاق', 'التحريم', 'الملك', 'القلم', 'الحاقة', 'المعارج', 'نوح',
  'الجن', 'المزمل', 'المدثر', 'القيامة', 'الإنسان', 'المرسلات', 'النبأ', 'النازعات', 'عبس', 'التكوير',
  'الانفطار', 'المطففين', 'الانشقاق', 'البروج', 'الطارق', 'الأعلى', 'الغاشية', 'الفجر', 'البلد',
  'الشمس', 'الليل', 'الضحى', 'الشرح', 'التين', 'العلق', 'القدر', 'البينة', 'الزلزلة', 'العاديات',
  'القارعة', 'التكاثر', 'العصر', 'الهمزة', 'الفيل', 'قريش', 'الماعون', 'الكوثر', 'الكافرون', 'النصر',
  'المسد', 'الإخلاص', 'الفلق', 'الناس',
]

export function surahNameAr(n) {
  return SURAH_NAMES_AR[n - 1] || ''
}
