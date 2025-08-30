import { Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import AdminDashboard from '@/components/admin/AdminDashboard'
import InstructorDashboard from '@/components/instructor/InstructorDashboard'
import StudentDashboard from '@/components/student/StudentDashboard'

export default function Dashboard() {
  const { user, profile, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/auth" replace />
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-4">Chargement du profil...</h2>
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary mx-auto"></div>
        </div>
      </div>
    )
  }

  // Render dashboard based on user role
  switch (profile.role) {
    case 'admin':
      return <AdminDashboard />
    case 'instructor':
      return <InstructorDashboard />
    case 'student':
    default:
      return <StudentDashboard />
  }
}