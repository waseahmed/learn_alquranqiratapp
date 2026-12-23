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
