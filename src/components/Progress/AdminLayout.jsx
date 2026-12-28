import { createContext, useCallback, useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { todayIso } from '../../services/assessment'
import { adminStudentStats } from '../../services/studentPortal'
import AdminSidePanel from './AdminSidePanel'

const FULL_KEY = 'aqqa.adminFullScreen'

export const AdminViewContext = createContext(null)

function readFullScreen() {
  try {
    return window.localStorage.getItem(FULL_KEY) !== '0'
  } catch {
    return true
  }
}

export default function AdminLayout() {
  const parent = useOutletContext()
  const { role, loading } = useAuth()
  const location = useLocation()
  const [stats, setStats] = useState(null)
  const [fetching, setFetching] = useState(false)
  const [fullScreen, setFullScreen] = useState(readFullScreen)

  const refreshAdminStats = useCallback(async () => {
    setFetching(true)
    const { data } = await adminStudentStats(null, todayIso())
    setFetching(false)
    if (data) setStats(data)
  }, [])

  useEffect(() => {
    if (role === 'admin') refreshAdminStats()
  }, [role, location.pathname, refreshAdminStats])

  const toggleFullScreen = useCallback(() => {
    setFullScreen((prev) => {
      try {
        window.localStorage.setItem(FULL_KEY, prev ? '0' : '1')
      } catch {
        // Keep the choice for this visit only.
      }
      return !prev
    })
  }, [])

  if (loading) return null
  if (role !== 'admin') return <Navigate to="/practice" replace />

  return (
    <AdminViewContext.Provider value={{ fullScreen, toggleFullScreen }}>
      <div className={`admin-shell${fullScreen ? ' admin-shell--full' : ''}`}>
        {!fullScreen && <AdminSidePanel stats={stats} loading={fetching} />}
        <div className="admin-shell-main">
          <Outlet
            context={{
              ...parent,
              onMenuToggle: undefined,
              adminStats: stats,
              refreshAdminStats,
            }}
          />
        </div>
      </div>
    </AdminViewContext.Provider>
  )
}
