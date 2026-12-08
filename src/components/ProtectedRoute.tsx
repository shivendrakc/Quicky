import { Navigate, Outlet } from 'react-router-dom'
import { useAuthSession } from '../lib/auth'

const ProtectedRoute = () => {
  const { loading, session } = useAuthSession()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1c140d]">
        <div className="w-8 h-8 border-4 border-[#d98b4f] border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}

export default ProtectedRoute
