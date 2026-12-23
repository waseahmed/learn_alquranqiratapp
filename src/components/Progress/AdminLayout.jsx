import { useCallback, useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { todayIso } from '../../services/assessment'
import { adminStudentStats } from '../../services/studentPortal'
import AdminSidePanel from './AdminSidePanel'

export default function AdminLayout() {
  const parent = useOutletContext()
  const { role, loading } = useAuth()
  const location = useLocation()
  const [stats, setStats] = useState(null)
  const [fetching, setFetching] = useState(false)

  const refreshAdminStats = useCallback(async () => {
    setFetching(true)
    const { data } = await adminStudentStats(null, todayIso())
    setFetching(false)
    if (data) setStats(data)
  }, [])

  useEffect(() => {
    if (role === 'admin') refreshAdminStats()
  }, [role, location.pathname, refreshAdminStats])

  if (loading) return null
  if (role !== 'admin') return <Navigate to="/practice" replace />

  return (
    <div className="admin-shell">
      <AdminSidePanel stats={stats} loading={fetching} />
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
  )
}
