import { Navigate, useLocation } from 'react-router-dom'
import { useBtz } from '../context/BtzContext'

export default function ProtectedRoute({ allowedRoles, fallbackTo = null, children }) {
  const { user, authLoading } = useBtz()
  const location = useLocation()

  if (authLoading) {
    return null
  }

  if (!user) {
    if (fallbackTo) {
      return <Navigate to={fallbackTo} replace />
    }
    const hash = allowedRoles?.includes('admin')
      ? '#admin'
      : allowedRoles?.includes('owner')
      ? '#owner'
      : ''
    return <Navigate to={`/login${hash}`} state={{ from: location.pathname + location.search }} replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (fallbackTo) {
      return <Navigate to={fallbackTo} replace />
    }
    if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />
    if (user.role === 'owner') return <Navigate to="/owner/dashboard" replace />
    return <Navigate to="/" replace />
  }

  return children
}
