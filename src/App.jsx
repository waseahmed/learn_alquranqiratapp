import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import { useStudentSession } from './contexts/StudentSessionContext'
import AdminStudentsPage from './pages/AdminStudentsPage.jsx'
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
  if (user || student) return <Navigate to="/practice" replace />
  return children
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
        <Route index element={<Navigate to="/practice" replace />} />
        <Route path="practice" element={<PracticePage />} />
        <Route path="practice/shadow" element={<ShadowPracticePage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="how-to-imitate" element={<HowToImitatePage />} />
        <Route path="common-mistakes" element={<CommonMistakesPage />} />
        <Route path="compare-audio" element={<Navigate to="/practice" replace />} />
        <Route path="my-attempts" element={<MyAttemptsPage />} />
        <Route path="admin/students" element={<AdminStudentsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
