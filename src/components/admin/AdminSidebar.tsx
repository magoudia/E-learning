import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { LayoutDashboard, Users, BookOpen, Settings, LogOut, BarChart3, CreditCard, GraduationCap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'

export default function AdminSidebar() {
  const { pathname } = useLocation()
  const { signOut, profile } = useAuth()
  const [searchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') || 'overview'

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="mt-6">
      <div className="px-3 text-[11px] uppercase tracking-wider text-muted-foreground/80 mb-2">{title}</div>
      <div className="space-y-1">
        {children}
      </div>
    </div>
  )

  const Item = ({ to, icon: Icon, label, matchTab }: { to: string; icon: any; label: string; matchTab?: string }) => (
    <Link to={to} className={cn(
      'flex items-center gap-3 px-3 py-2 rounded-md text-sm hover:bg-muted transition-colors',
      (pathname === '/dashboard' && matchTab ? activeTab === matchTab : pathname === to) ? 'bg-muted font-medium' : 'text-foreground/90'
    )}>
      <Icon className="h-4 w-4" />
      <span>{label}</span>
    </Link>
  )

  return (
    <aside className="hidden lg:block w-64 shrink-0 border-r bg-card/40 backdrop-blur">
      <div className="h-16 border-b px-4 flex items-center text-sm text-muted-foreground">Administration</div>
      <div className="p-3">
        <Section title="Principal">
          <Item to="/dashboard?tab=overview" matchTab="overview" icon={LayoutDashboard} label="Dashboard" />
        </Section>

        <Section title="Gestion">
          <Item to="/dashboard?tab=users" matchTab="users" icon={Users} label="Utilisateurs" />
          <Item to="/dashboard?tab=courses" matchTab="courses" icon={BookOpen} label="Cours" />
          <Item to="/dashboard?tab=enrollments" matchTab="enrollments" icon={GraduationCap} label="Inscriptions" />
          <Item to="/dashboard?tab=orders" matchTab="orders" icon={CreditCard} label="Commandes & Paiements" />
          <Item to="/admin/notifications" icon={BookOpen} label="Notifications" />
        </Section>

        <Section title="Analytique">
          <Item to="/dashboard?tab=analytics" matchTab="analytics" icon={BarChart3} label="Rapports" />
        </Section>

        <Section title="Paramètres">
          <Item to="/dashboard?tab=settings" matchTab="settings" icon={Settings} label="Paramètres" />
        </Section>

        <div className="mt-8 border-t pt-3">
          <div className="px-3 text-xs text-muted-foreground mb-2 truncate">{profile?.email ?? ''}</div>
          <Button variant="ghost" className="w-full justify-start" onClick={signOut}>
            <LogOut className="h-4 w-4 mr-2" /> Déconnexion
          </Button>
        </div>
      </div>
    </aside>
  )
}
