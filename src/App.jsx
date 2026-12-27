import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import { useStudentSession } from './contexts/StudentSessionContext'
import AdminStudentsPage from './pages/AdminStudentsPage.jsx'
import AdminProgressPage from './pages/admin/AdminProgressPage.jsx'
import AdminStudentSheetPage from './pages/admin/AdminStudentSheetPage.jsx'
import AdminDailyScoresPage from './pages/admin/AdminDailyScoresPage.jsx'
import AdminImportPage from './pages/admin/AdminImportPage.jsx'
import AdminReportsPage from './pages/admin/AdminReportsPage.jsx'
import AdminAttendancePage from './pages/admin/AdminAttendancePage.jsx'
import AdminComparePage from './pages/admin/AdminComparePage.jsx'
import AdminCorrectionsPage from './pages/admin/AdminCorrectionsPage.jsx'
import MyCorrectionsPage from './pages/MyCorrectionsPage.jsx'
import AdminLayout from './components/Progress/AdminLayout.jsx'
import StudentHomePage from './pages/StudentHomePage.jsx'
import MyProgressPage from './pages/MyProgressPage.jsx'
import { AuthLoader } from './components/Auth/AuthLoader'
import AppLayout from './components/Layout/AppLayout'
import LoginPage from './pages/LoginPage'
import PracticePage from './pages/PracticePage.jsx'
import ShadowPracticePage from './pages/ShadowPracticePage.jsx'
import HowToImitatePage from './pages/HowToImitatePage.jsx'
import CommonMistakesPage from './pages/CommonMistakesPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import MyAttemptsPage from './pages/MyAttemptsPage.jsx'
import LiveParentPage from './pages/live/LiveParentPage.jsx'
import LiveAdminPage from './pages/live/LiveAdminPage.jsx'
import LiveAdminAnalysisPage from './pages/live/LiveAdminAnalysisPage.jsx'
import LivePresentPage from './pages/live/LivePresentPage.jsx'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const { student } = useStudentSession()
  if (loading) return <AuthLoader />
  if (!user && !student) return <Navigate to="/login" replace />
  return children
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth()
  const { student } = useStudentSession()
  if (loading) return <AuthLoader />
  if (user || student) return <Navigate to="/" replace />
  return children
}

function HomeRedirect() {
  const { user, profile, role } = useAuth()
  const { student } = useStudentSession()
  const [waited, setWaited] = useState(false)
  const profilePending = Boolean(user) && !profile && role !== 'admin'

  useEffect(() => {
    if (!profilePending) return undefined
    const t = window.setTimeout(() => setWaited(true), 1500)
    return () => window.clearTimeout(t)
  }, [profilePending])

  if (role === 'admin') return <Navigate to="/admin/progress" replace />
  if (profilePending && !waited) return <AuthLoader />
  if (!user && student) return <Navigate to="/home" replace />
  return <Navigate to="/practice" replace />
}

export default function App() {
  const { loading } = useAuth()

  if (loading) {
    return <AuthLoader />
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route path="/live/parent" element={<LiveParentPage />} />
      <Route path="/live/admin" element={<LiveAdminPage />} />
      <Route path="/live/admin/present" element={<LivePresentPage />} />
      <Route path="/live/admin/analysis" element={<LiveAdminAnalysisPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<HomeRedirect />} />
        <Route path="home" element={<StudentHomePage />} />
        <Route path="my-progress" element={<MyProgressPage />} />
        <Route path="my-corrections" element={<MyCorrectionsPage />} />
        <Route path="practice" element={<PracticePage />} />
        <Route path="practice/shadow" element={<ShadowPracticePage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="how-to-imitate" element={<HowToImitatePage />} />
        <Route path="common-mistakes" element={<CommonMistakesPage />} />
        <Route path="compare-audio" element={<Navigate to="/practice" replace />} />
        <Route path="my-attempts" element={<MyAttemptsPage />} />
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/progress" replace />} />
          <Route path="students" element={<AdminStudentsPage />} />
          <Route path="progress" element={<AdminProgressPage />} />
          <Route path="progress/:studentId" element={<AdminStudentSheetPage />} />
          <Route path="scores" element={<AdminDailyScoresPage />} />
          <Route path="import" element={<AdminImportPage />} />
          <Route path="attendance" element={<AdminAttendancePage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="compare" element={<AdminComparePage />} />
          <Route path="corrections" element={<AdminCorrectionsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
