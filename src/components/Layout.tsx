import { ReactNode, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/hooks/useAuth'
import { LogOut, Settings, User, Bell } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '@/integrations/supabase/client'

interface LayoutProps {
  children: ReactNode
}

export default function Layout({ children }: LayoutProps) {
  const { user, profile, signOut } = useAuth()
  const [unreadCount, setUnreadCount] = useState<number>(0)
  const isAdmin = profile?.role === 'admin'
  const navigate = useNavigate()

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null
    const fetchCount = async () => {
      if (!profile?.id) return
      const { count, error } = await supabase
        .from('notification_recipients')
        .select('id', { count: 'exact', head: true })
        .eq('profile_id', profile.id)
        .is('read_at', null)
      if (!error && typeof count === 'number') {
        setUnreadCount(count)
      }
    }
    fetchCount()
    // Realtime updates on inserts/updates for this user's rows
    if (profile?.id) {
      channel = supabase
        .channel('notif_recips_' + profile.id)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notification_recipients',
            filter: `profile_id=eq.${profile.id}`,
          },
          () => fetchCount()
        )
        .subscribe()
    }
    return () => {
      if (channel) supabase.removeChannel(channel)
    }
  }, [profile?.id])

  const getInitials = (firstName?: string | null, lastName?: string | null) => {
    return `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase() || 'U'
  }

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return 'Administrateur'
      case 'instructor':
        return 'Instructeur'
      case 'student':
        return 'Étudiant'
      default:
        return 'Utilisateur'
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="flex h-16 items-center px-4">
          <Link to="/dashboard" className="flex items-center space-x-4">
            <span className="logo-badge--brand animate-onload-up">
              <img src="/logo.jpg" alt="IAI - Learning" className="brand-logo brand-logo--invert" />
            </span>
            <div>
              <h1 className="text-xl font-semibold text-brand-gradient">IAI - Learning</h1>
              <p className="text-xs text-muted-foreground">
                {getRoleBadge(profile?.role || 'student')}
              </p>
            </div>
          </Link>

          <div className="ml-auto flex items-center space-x-4">
            {/* Catalogue */}
            <Button
              variant="ghost"
              className="h-8 px-2"
              onClick={() => navigate('/courses')}
            >
              Catalogue
            </Button>
            {/* Notifications bell */}
            <Link to={isAdmin ? '/admin/notifications' : '/notifications'} className="relative inline-flex">
              <Button variant="ghost" className="h-8 w-8 p-0" aria-label="Notifications">
                <Bell className="h-5 w-5" />
              </Button>
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] h-4 min-w-[16px] px-1">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={profile?.avatar_url || ''} alt="Avatar" />
                    <AvatarFallback>
                      {getInitials(profile?.first_name, profile?.last_name)}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">
                      {profile?.first_name} {profile?.last_name}
                    </p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {profile?.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile">
                    <User className="mr-2 h-4 w-4" />
                    <span>Profil</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/profile">
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Paramètres</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut}>
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Se déconnecter</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>
    </div>
  )
}