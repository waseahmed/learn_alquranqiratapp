import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { readStudentSession, studentPhotoUrl, writeStudentSession } from '../services/studentPortal'

const StudentSessionContext = createContext(null)

export function StudentSessionProvider({ children }) {
  const [student, setStudent] = useState(() => readStudentSession())

  const signInStudent = useCallback((row) => {
    const next = {
      id: row.id,
      fullName: row.full_name || row.fullName,
      mobile: row.mobile || '',
      photoUrl: row.photoUrl || studentPhotoUrl(row.photo_path),
      isHafiz: Boolean(row.is_hafiz ?? row.isHafiz),
    }
    writeStudentSession(next)
    setStudent(next)
  }, [])

  const signOutStudent = useCallback(() => {
    writeStudentSession(null)
    setStudent(null)
  }, [])

  const value = useMemo(
    () => ({ student, signInStudent, signOutStudent }),
    [student, signInStudent, signOutStudent],
  )

  return (
    <StudentSessionContext.Provider value={value}>{children}</StudentSessionContext.Provider>
  )
}

export function useStudentSession() {
  const ctx = useContext(StudentSessionContext)
  if (!ctx) throw new Error('useStudentSession must be used within StudentSessionProvider')
  return ctx
}
