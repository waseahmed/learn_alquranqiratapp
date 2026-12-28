// Practice preferences for students who sign in with a mobile number.
// These students have no Supabase auth user, so their choices stay on this device.

const keyFor = (studentId) => `aqqa.studentPrefs.${studentId}`

export function readStudentPrefs(studentId) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(keyFor(studentId)) || '{}')
    return {
      preferences: saved?.preferences && typeof saved.preferences === 'object' ? saved.preferences : {},
      bookmarks: Array.isArray(saved?.bookmarks) ? saved.bookmarks : [],
    }
  } catch {
    return { preferences: {}, bookmarks: [] }
  }
}

export function writeStudentPrefs(studentId, patch) {
  const next = { ...readStudentPrefs(studentId), ...patch }
  try {
    window.localStorage.setItem(keyFor(studentId), JSON.stringify(next))
  } catch {
    // Storage can be unavailable in private browsing; the choice still applies for this visit.
  }
  return next
}
