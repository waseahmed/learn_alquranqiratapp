import { supabase } from './supabase'

const SESSION_KEY = 'aqqa_portal_student'

export function readStudentSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function writeStudentSession(student) {
  if (!student) {
    localStorage.removeItem(SESSION_KEY)
    return
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify(student))
}

export function studentPhotoUrl(photoPath) {
  if (!photoPath || !supabase) return ''
  const { data } = supabase.storage.from('student-photos').getPublicUrl(photoPath)
  return data?.publicUrl || ''
}

export function normalizeMobile(value) {
  return String(value || '').replace(/\D/g, '')
}

export function compressStudentPhoto(file, maxEdge = 720, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const scale = Math.min(1, maxEdge / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url)
          if (!blob) reject(new Error('Could not prepare the photo.'))
          else resolve(blob)
        },
        'image/jpeg',
        quality,
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read that photo.'))
    }
    img.src = url
  })
}

export async function uploadStudentPhoto(file) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const blob = await compressStudentPhoto(file)
  const path = `registrations/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from('student-photos').upload(path, blob, {
    contentType: 'image/jpeg',
    upsert: false,
  })
  if (error) throw error
  return path
}

export async function registerStudent(payload) {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') }
  const { data, error } = await supabase.rpc('portal_register_student', {
    p_full_name: payload.fullName,
    p_date_of_birth: payload.dateOfBirth,
    p_is_hafiz: payload.isHafiz,
    p_completed_paras: payload.completedParas,
    p_mobile: payload.mobile,
    p_photo_path: payload.photoPath || null,
  })
  return { data, error }
}

export async function lookupStudentsByPhone(mobile) {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') }
  const { data, error } = await supabase.rpc('portal_phone_lookup', { p_mobile: mobile })
  return { data, error }
}

export async function adminListStudents() {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') }
  const { data, error } = await supabase.rpc('portal_admin_list_students')
  return { data: Array.isArray(data) ? data : [], error }
}

export async function adminSetStudentStatus(id, status) {
  if (!supabase) return { error: new Error('Supabase is not configured.') }
  const { error } = await supabase.rpc('portal_admin_set_status', {
    p_id: id,
    p_status: status,
  })
  return { error }
}

async function rpc(name, params) {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') }
  const { data, error } = await supabase.rpc(name, params)
  return { data, error }
}

export function adminSetStudentLogin(id, enabled) {
  return rpc('portal_admin_set_login', { p_id: id, p_enabled: enabled })
}

export function adminSetStudentMentor(id, mentor) {
  return rpc('portal_admin_set_mentor', { p_id: id, p_mentor: mentor })
}

export async function adminProgressOverview() {
  const { data, error } = await rpc('portal_admin_progress_overview')
  return { data: Array.isArray(data) ? data : [], error }
}

export function adminStudentSheet(studentId) {
  return rpc('portal_admin_student_sheet', { p_student_id: studentId })
}

export async function adminSessionsOn(date) {
  const { data, error } = await rpc('portal_admin_sessions_on', { p_date: date })
  return { data: Array.isArray(data) ? data : [], error }
}

export function adminSaveScore(sessionId, scores) {
  return rpc('portal_admin_save_score', {
    p_session_id: sessionId,
    p_h: scores.score_h,
    p_t: scores.score_t,
    p_r: scores.score_r,
    p_s: scores.score_s,
    p_w: scores.score_w,
    p_c: scores.score_c,
    p_prompts: scores.prompts,
    p_corrections: scores.corrections,
  })
}

/** rows: [{ id: sessionId, status: 'present' | 'late' | 'absent' | 'excused' | null }] */
export function adminSaveAttendance(rows) {
  return rpc('portal_admin_save_attendance', { p_rows: rows })
}

export function adminImportStudents(rows) {
  return rpc('portal_admin_import_students', { p_rows: rows })
}

export function adminImportPlan(rows, replace) {
  return rpc('portal_admin_import_plan', { p_rows: rows, p_replace: Boolean(replace) })
}

export async function adminStudentStats(round, today) {
  const { data, error } = await rpc('portal_admin_student_stats', {
    p_round: round ?? null,
    p_today: today ?? null,
  })
  return { data, error }
}

export async function adminExportPlan() {
  const { data, error } = await rpc('portal_admin_export_plan')
  return { data: Array.isArray(data) ? data : [], error }
}

async function removePhotoFile(path) {
  if (!supabase || !path) return
  try {
    await supabase.storage.from('student-photos').remove([path])
  } catch {
    // Cleanup is best-effort; the student record is already updated.
  }
}

export async function adminUpdateStudent(id, values, newPhotoFile) {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') }
  let photoPath = null
  try {
    if (newPhotoFile) photoPath = await uploadStudentPhoto(newPhotoFile)
  } catch (err) {
    return { data: null, error: err }
  }
  const { data, error } = await supabase.rpc('portal_admin_update_student', {
    p_id: id,
    p_full_name: values.fullName,
    p_date_of_birth: values.dateOfBirth || null,
    p_is_hafiz: values.isHafiz,
    p_completed_paras: values.isHafiz ? [] : values.completedParas,
    p_mobile: values.mobile,
    p_mentor: values.mentor || null,
    p_status: values.status,
    p_login_enabled: values.loginEnabled,
    p_photo_path: photoPath,
    p_clear_photo: Boolean(values.clearPhoto) && !photoPath,
  })
  if (error) {
    await removePhotoFile(photoPath)
    return { data: null, error }
  }
  await removePhotoFile(data?.old_photo_path)
  return { data: data?.student || null, error: null }
}

export async function adminDeleteStudent(id) {
  if (!supabase) return { error: new Error('Supabase is not configured.') }
  const { data, error } = await supabase.rpc('portal_admin_delete_student', { p_id: id })
  if (error) return { error }
  await removePhotoFile(data)
  return { error: null }
}

export function fetchStudentProgress(studentId, mobile) {
  return rpc('portal_student_progress', { p_student_id: studentId, p_mobile: mobile })
}

export async function adminListIssues(studentId) {
  const { data, error } = await rpc('portal_admin_list_issues', { p_student_id: studentId })
  return { data: Array.isArray(data) ? data : [], error }
}

export function adminSaveIssue(payload) {
  const issues = payload.issues || []
  return rpc('portal_admin_save_issue', {
    p_student_id: payload.studentId,
    p_juz: payload.juz,
    p_page: payload.page,
    p_surah: payload.surah,
    p_ayah: payload.ayah,
    p_word_pos: payload.wordPos,
    p_letter_index: payload.letterIndex,
    p_letter_text: payload.letter,
    p_word_text: payload.word,
    p_issue_types: payload.types || [...new Set(issues.map((item) => item.category))],
    p_note: payload.note,
    p_session_date: payload.sessionDate,
    p_assessment_type: payload.assessmentType || 'tajweed',
    p_scope: payload.scope || 'harf',
    p_letter_end: payload.letterEnd ?? payload.letterIndex,
    p_word_end: payload.wordEnd ?? payload.wordPos,
    p_original_text: payload.originalText || payload.word,
    p_issues: issues,
  })
}

export function fetchAssessmentCatalog() {
  return rpc('portal_assessment_catalog', {})
}

export function adminSetIssueStatus(id, status) {
  return rpc('portal_admin_set_issue_status', { p_id: id, p_status: status })
}

export function adminDeleteIssue(id) {
  return rpc('portal_admin_delete_issue', { p_id: id })
}

export async function fetchStudentIssues(studentId, mobile) {
  const { data, error } = await rpc('portal_student_issues', {
    p_student_id: studentId,
    p_mobile: mobile,
  })
  return { data: Array.isArray(data) ? data : [], error }
}

export function markStudentIssue(studentId, mobile, id, corrected) {
  return rpc('portal_student_mark_issue', {
    p_student_id: studentId,
    p_mobile: mobile,
    p_id: id,
    p_corrected: corrected,
  })
}
