const ROUND_TITLE_DEFAULT = 'Round 1 - Hifz assessment'

export const STUDENT_COLUMNS = [
  { key: 'id', header: 'Student ID (leave blank for new)', aliases: ['id', 'studentid'], width: 38 },
  { key: 'full_name', header: 'Full name', aliases: ['name', 'studentname'], width: 26 },
  { key: 'date_of_birth', header: 'Date of birth (YYYY-MM-DD)', aliases: ['dob'], width: 16 },
  { key: 'mobile', header: 'Mobile', aliases: ['mobilenumber', 'phone', 'phonenumber'], width: 16 },
  { key: 'is_hafiz', header: 'Is Hafiz (Yes/No)', aliases: ['hafiz'], width: 12 },
  { key: 'completed_paras', header: 'Completed paras (e.g. 1-5, 30)', aliases: ['paras'], width: 24 },
  { key: 'mentor_name', header: 'Mentor', aliases: ['mentorname'], width: 22 },
  { key: 'status', header: 'Status (approved/pending/rejected)', aliases: [], width: 14 },
  { key: 'login_enabled', header: 'Login enabled (Yes/No)', aliases: ['login'], width: 12 },
]

export const PLAN_COLUMNS = [
  { key: 'student_id', header: 'Student ID', aliases: ['id'], width: 38 },
  { key: 'full_name', header: 'Student name', aliases: ['name', 'fullname'], width: 24 },
  { key: 'mobile', header: 'Mobile', aliases: ['phone'], width: 15 },
  { key: 'mentor_name', header: 'Mentor', aliases: [], width: 20 },
  { key: 'round_no', header: 'Round #', aliases: ['roundno', 'roundnumber'], width: 8 },
  { key: 'round_title', header: 'Round title', aliases: [], width: 26 },
  { key: 'session_no', header: 'Session #', aliases: ['sessionno', 'sessionnumber', 'sno'], width: 9 },
  { key: 'practice_date', header: 'Practice date (YYYY-MM-DD)', aliases: ['date'], width: 15 },
  { key: 'taraweeh_session', header: 'Taraweeh session', aliases: ['taraweeh'], width: 16 },
  { key: 'assigned_para', header: 'Assigned para', aliases: ['para'], width: 24 },
  {
    key: 'safha_range',
    header: 'Saffa',
    aliases: ['safha', 'safharange', 'saffarange', 'safa', 'safah', 'saffas', 'pages'],
    width: 14,
  },
  { key: 'rakah_range', header: "Rak'ahs", aliases: ['rakah', 'rakahrange', 'rakats', 'rakat'], width: 12 },
  { key: 'score_h', header: 'H (Hifz)', aliases: [], width: 6 },
  { key: 'score_t', header: 'T (Tajweed)', aliases: [], width: 6 },
  { key: 'score_r', header: 'R (Rawani)', aliases: [], width: 6 },
  { key: 'score_s', header: 'S (Husn-e-Saut)', aliases: [], width: 6 },
  { key: 'score_w', header: 'W (Waqf/Ibtida)', aliases: [], width: 6 },
  { key: 'score_c', header: 'C (Confidence)', aliases: [], width: 6 },
  { key: 'prompts', header: 'Prompts', aliases: [], width: 8 },
  { key: 'corrections', header: 'Corrections / Ayah / Initials', aliases: ['notes'], width: 30 },
]

function loadXlsx() {
  return import('xlsx')
}

function normHeader(h) {
  return String(h || '')
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9#]/g, '')
    .replace(/#/g, 'no')
}

function headerMap(columns) {
  const map = new Map()
  for (const c of columns) {
    map.set(normHeader(c.header), c.key)
    map.set(normHeader(c.key), c.key)
    for (const a of c.aliases) map.set(normHeader(a), c.key)
  }
  return map
}

function pad(n) {
  return String(n).padStart(2, '0')
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function toIsoDate(value, XLSX) {
  if (value == null || value === '') return null
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw new Error('Invalid date')
    const d = new Date(value.getTime() + 12 * 3600 * 1000)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  if (typeof value === 'number') {
    const p = XLSX.SSF.parse_date_code(value)
    if (!p) throw new Error('Invalid date')
    return `${p.y}-${pad(p.m)}-${pad(p.d)}`
  }
  const s = String(value).trim()
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/)
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`
  m = s.match(/^(\d{1,2})[\s-]+([a-z]{3})[a-z]*[\s-]+(\d{4})$/i)
  if (m && MONTHS.includes(m[2].toLowerCase())) {
    return `${m[3]}-${pad(MONTHS.indexOf(m[2].toLowerCase()) + 1)}-${pad(m[1])}`
  }
  throw new Error(`Date "${s}" not understood — use YYYY-MM-DD`)
}

function toYesNo(value) {
  if (value === true || value === false) return value
  const s = String(value ?? '').trim().toLowerCase()
  if (!s) return null
  if (['yes', 'y', 'true', '1', 'hafiz'].includes(s)) return true
  if (['no', 'n', 'false', '0'].includes(s)) return false
  throw new Error(`"${value}" should be Yes or No`)
}

function toParaList(value) {
  const s = String(value ?? '').trim()
  if (!s) return []
  const out = new Set()
  for (const part of s.split(/[,;\s]+/).filter(Boolean)) {
    const range = part.match(/^(\d+)[-–](\d+)$/)
    if (range) {
      const a = Number(range[1])
      const b = Number(range[2])
      for (let n = Math.min(a, b); n <= Math.max(a, b); n += 1) out.add(n)
    } else if (/^\d+$/.test(part)) {
      out.add(Number(part))
    } else {
      throw new Error(`Paras "${s}" not understood — use e.g. 1-5, 30`)
    }
  }
  return [...out].filter((n) => n >= 1 && n <= 30).sort((a, b) => a - b)
}

// Saffa / Rak'ah ranges such as "1–8", "6–15" or "16–20 / 1–5" are kept as typed.
// If Excel turned "1-8" into a date (1 Aug), turn it back into "1-8".
function rangeText(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return ''
    const d = new Date(value.getTime() + 12 * 3600 * 1000)
    return `${d.getDate()}-${d.getMonth() + 1}`
  }
  return text(value)
}

function toIntOrNull(value, label, min, max) {
  if (value == null || String(value).trim() === '') return null
  const n = Number(String(value).trim())
  if (!Number.isFinite(n) || !Number.isInteger(n)) throw new Error(`${label} must be a whole number`)
  if ((min != null && n < min) || (max != null && n > max)) {
    throw new Error(`${label} must be between ${min} and ${max}`)
  }
  return n
}

function text(value) {
  if (value == null) return ''
  if (typeof value === 'number') return String(value)
  return String(value).trim()
}

function compressParas(paras) {
  if (!paras?.length) return ''
  const out = []
  let start = paras[0]
  let prev = paras[0]
  for (let i = 1; i <= paras.length; i += 1) {
    const n = paras[i]
    if (n === prev + 1) {
      prev = n
      continue
    }
    out.push(start === prev ? `${start}` : `${start}-${prev}`)
    start = n
    prev = n
  }
  return out.join(', ')
}

async function readSheetRows(file, columns, preferredSheet) {
  const XLSX = await loadXlsx()
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true })
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase() === preferredSheet.toLowerCase()) || wb.SheetNames[0]
  const ws = wb.Sheets[sheetName]
  const raw = XLSX.utils.sheet_to_json(ws, { defval: '', raw: true })
  const map = headerMap(columns)
  const rows = raw.map((r, i) => {
    const mapped = { __row: i + 2 }
    for (const [h, v] of Object.entries(r)) {
      const key = map.get(normHeader(h))
      if (key) mapped[key] = v
    }
    return mapped
  })
  return { XLSX, rows }
}

function normName(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLowerCase()
}

// Same mobile + name, and the same date of birth (or one side has none).
function isSameStudent(a, b) {
  return (
    a.mobile === b.mobile &&
    normName(a.full_name) === normName(b.full_name) &&
    (!a.date_of_birth || !b.date_of_birth || a.date_of_birth === b.date_of_birth)
  )
}

export async function parseStudentsFile(file) {
  const { XLSX, rows } = await readSheetRows(file, STUDENT_COLUMNS, 'Students')
  const out = []
  const errors = []
  for (const r of rows) {
    if (!text(r.full_name) && !text(r.mobile)) continue
    try {
      const isHafiz = toYesNo(r.is_hafiz)
      const login = toYesNo(r.login_enabled)
      const candidate = {
        full_name: text(r.full_name),
        mobile: text(r.mobile).replace(/\D/g, ''),
        date_of_birth: toIsoDate(r.date_of_birth, XLSX),
      }
      const earlier = out.find((o) => isSameStudent(o, candidate))
      if (earlier) {
        throw new Error(
          `Duplicate of row ${earlier.row} in this file (same name, mobile and date of birth)`,
        )
      }
      out.push({
        row: r.__row,
        id: text(r.id) || null,
        full_name: text(r.full_name),
        date_of_birth: toIsoDate(r.date_of_birth, XLSX),
        mobile: text(r.mobile).replace(/\D/g, ''),
        is_hafiz: isHafiz ?? false,
        completed_paras: isHafiz ? [] : toParaList(r.completed_paras),
        mentor_name: text(r.mentor_name) || null,
        status: text(r.status).toLowerCase() || 'approved',
        login_enabled: login ?? true,
      })
    } catch (err) {
      errors.push({ row: r.__row, message: err.message })
    }
  }
  return { rows: out, errors }
}

export async function parsePlanFile(file) {
  const { XLSX, rows } = await readSheetRows(file, PLAN_COLUMNS, 'Plan')
  const out = []
  const errors = []
  for (const r of rows) {
    const hasPlan = ['session_no', 'practice_date', 'assigned_para', 'safha_range', 'rakah_range'].some(
      (k) => text(r[k] instanceof Date ? 'x' : r[k]),
    )
    if (!hasPlan) continue
    try {
      const row = {
        row: r.__row,
        student_id: text(r.student_id) || null,
        full_name: text(r.full_name) || null,
        mobile: text(r.mobile).replace(/\D/g, '') || null,
        mentor_name: text(r.mentor_name) || null,
        round_no: toIntOrNull(r.round_no, 'Round #', 1, 99) ?? 1,
        round_title: text(r.round_title) || null,
        session_no: toIntOrNull(r.session_no, 'Session #', 1, 999),
        practice_date: toIsoDate(r.practice_date, XLSX),
        taraweeh_session: text(r.taraweeh_session) || null,
        assigned_para: text(r.assigned_para) || null,
        safha_range: rangeText(r.safha_range) || null,
        rakah_range: rangeText(r.rakah_range) || null,
        prompts: toIntOrNull(r.prompts, 'Prompts', 0, 999),
        corrections: text(r.corrections) || null,
      }
      for (const k of ['score_h', 'score_t', 'score_r', 'score_s', 'score_w', 'score_c']) {
        row[k] = toIntOrNull(r[k], `Score ${k.slice(-1).toUpperCase()}`, 1, 10)
      }
      if (row.session_no == null) throw new Error('Session # is required')
      if (!row.student_id && !row.mobile) throw new Error('Student ID or Mobile is required')
      out.push(row)
    } catch (err) {
      errors.push({ row: r.__row, message: err.message })
    }
  }
  return { rows: out, errors }
}

function buildSheet(XLSX, columns, dataRows) {
  const aoa = [columns.map((c) => c.header), ...dataRows.map((r) => columns.map((c) => r[c.key] ?? ''))]
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  ws['!cols'] = columns.map((c) => ({ wch: c.width }))
  ws['!freeze'] = { xSplit: 0, ySplit: 1 }
  return ws
}

function instructionsSheet(XLSX, lines) {
  const ws = XLSX.utils.aoa_to_sheet(lines.map((l) => [l]))
  ws['!cols'] = [{ wch: 110 }]
  return ws
}

export async function downloadTable(filename, sheetName, headers, rows) {
  const XLSX = await loadXlsx()
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows])
  ws['!cols'] = headers.map((h, i) => ({
    wch: Math.max(String(h).length, ...rows.map((r) => String(r[i] ?? '').length)) + 2,
  }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  XLSX.writeFile(wb, filename)
}

export async function downloadStudentsTemplate(students) {
  const XLSX = await loadXlsx()
  const data = students.map((s) => ({
    id: s.id,
    full_name: s.full_name,
    date_of_birth: s.date_of_birth || '',
    mobile: s.mobile,
    is_hafiz: s.is_hafiz ? 'Yes' : 'No',
    completed_paras: s.is_hafiz ? '' : compressParas(s.completed_paras || []),
    mentor_name: s.mentor_name || '',
    status: s.status,
    login_enabled: s.login_enabled === false ? 'No' : 'Yes',
  }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, buildSheet(XLSX, STUDENT_COLUMNS, data), 'Students')
  XLSX.utils.book_append_sheet(
    wb,
    instructionsSheet(XLSX, [
      'Students import — how to fill this sheet',
      '',
      'Existing students are listed with their Student ID. Edit any cell and upload to update them.',
      'New student: add a row and leave Student ID blank. Name and Mobile are required.',
      'Duplicates are never imported: a row with the same name + mobile + date of birth as an existing student (or an earlier row) is skipped and reported.',
      'To change an existing student, keep the Student ID on the row — rows with an ID are updated, not added.',
      'Date of birth: YYYY-MM-DD (e.g. 2014-05-21). DD/MM/YYYY also works.',
      'Is Hafiz: Yes or No. Completed paras only matter when Is Hafiz = No (e.g. 1-5, 29, 30).',
      'Status: approved, pending or rejected. Blank = approved.',
      'Login enabled: Yes or No. Blank = Yes. Only approved students with login enabled can sign in.',
      'Do not rename the header row.',
    ]),
    'Instructions',
  )
  XLSX.writeFile(wb, 'aqqa-students.xlsx')
}

export async function downloadPlanTemplate(students, planRows) {
  const XLSX = await loadXlsx()
  const withPlan = new Set(planRows.map((p) => p.student_id))
  const data = planRows.map((p) => ({
    ...p,
    round_title: p.round_title || '',
    practice_date: p.practice_date || '',
  }))
  for (const s of students) {
    if (withPlan.has(s.id) || s.status === 'rejected') continue
    data.push({
      student_id: s.id,
      full_name: s.full_name,
      mobile: s.mobile,
      mentor_name: s.mentor_name || '',
      round_no: 1,
      round_title: ROUND_TITLE_DEFAULT,
    })
  }
  data.sort(
    (a, b) =>
      String(a.full_name).localeCompare(String(b.full_name)) ||
      (a.round_no || 0) - (b.round_no || 0) ||
      (a.session_no || 0) - (b.session_no || 0),
  )
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, buildSheet(XLSX, PLAN_COLUMNS, data), 'Plan')
  XLSX.utils.book_append_sheet(
    wb,
    instructionsSheet(XLSX, [
      'Taraweeh plan import — one row per student per session',
      '',
      'Student ID identifies the student (already filled for current students). For a student without an ID, fill Mobile and Student name exactly as registered.',
      'Copy a student row once per session and fill Session # (1, 2, 3 …), Practice date, Taraweeh session (e.g. 03 Ramadan), Assigned para (e.g. Tilkar Rusul (3)), Saffa (e.g. 1-8, or 16-20 / 1-5 for two ranges) and Rak\'ahs (e.g. 1-8).',
      'Tip: format the Saffa and Rak\'ahs columns as Text so Excel does not turn 1-8 into a date (the import repairs this if it happens).',
      'Round # / Round title group sessions (e.g. 1 / Round 1 - Hifz assessment). Blank Round # = 1.',
      'Rows without Session #, date, para, safha and rak\'ahs are ignored, so the starter rows can stay as they are.',
      'Uploading again updates the same Student + Round + Session # instead of creating duplicates.',
      'Scores (H, T, R, S, W, C) are optional, 1–10. Use them to back-fill paper scores; blank cells keep existing scores.',
      'H = Hifz, T = Tajweed, R = Rawani, S = Husn-e-Saut, W = Waqf/Ibtida, C = Confidence. Record prompts separately.',
      'Mentor fills the student\'s mentor name. Do not rename the header row.',
    ]),
    'Instructions',
  )
  XLSX.writeFile(wb, 'aqqa-taraweeh-plan.xlsx')
}
