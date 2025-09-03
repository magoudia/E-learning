import { useState, useEffect, useMemo } from 'react'
import i18n from '@/i18n'
import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/hooks/useAuth'
import Layout from '@/components/Layout'
import AdminSidebar from '@/components/admin/AdminSidebar'
import { Users, BookOpen, GraduationCap, TrendingUp, Plus, Settings, BarChart3, Pencil, Trash2, Search as SearchIcon } from 'lucide-react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

interface DashboardStats {
  totalUsers: number
  totalCourses: number
  totalEnrollments: number
  publishedCourses: number
}

export default function AdminDashboard() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    totalCourses: 0,
    totalEnrollments: 0,
    publishedCourses: 0
  })
  const [loading, setLoading] = useState(true)
  const [courses, setCourses] = useState<any[]>([])
  const [coursesLoading, setCoursesLoading] = useState(true)
  const [q, setQ] = useState('')
  const [users, setUsers] = useState<any[]>([])
  const [usersLoading, setUsersLoading] = useState(true)
  const [orders, setOrders] = useState<any[]>([])
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [enrollments, setEnrollments] = useState<any[]>([])
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const currentTab = searchParams.get('tab') || 'overview'

  // Settings state (current user settings)
  const [settingsLoading, setSettingsLoading] = useState(false)
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [settingsTheme, setSettingsTheme] = useState<'light'|'dark'|'system'>('system')
  const [settingsLocale, setSettingsLocale] = useState<'fr'|'en'>('fr')
  const [settingsEmailNotif, setSettingsEmailNotif] = useState<boolean>(true)
  const [rolesSaving, setRolesSaving] = useState<Record<string, boolean>>({})

  useEffect(() => {
    fetchStats()
    fetchCourses()
    fetchUsers()
    fetchOrders()
    fetchEnrollments()
  }, [])

  // Load current user's settings
  useEffect(() => {
    if (!profile?.id) return
    const loadSettings = async () => {
      try {
        setSettingsLoading(true)
        const { data, error } = await (supabase as any)
          .from('user_settings')
          .select('theme, locale, email_notifications')
          .eq('profile_id', profile.id)
          .maybeSingle()
        if (error) throw error
        if (data) {
          setSettingsTheme((data.theme as any) ?? 'system')
          setSettingsLocale((data.locale as any) ?? 'fr')
          setSettingsEmailNotif(Boolean(data.email_notifications))
        } else {
          // defaults
          setSettingsTheme('system')
          setSettingsLocale('fr')
          setSettingsEmailNotif(true)
        }
      } catch (e: any) {
        toast({ title: 'Erreur chargement paramètres', description: e.message, variant: 'destructive' })
      } finally {
        setSettingsLoading(false)
      }
    }
    loadSettings()
  }, [profile?.id])

  const fetchStats = async () => {
    try {
      // Fetch users count
      const { count: usersCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })

      // Fetch courses count
      const { count: coursesCount } = await supabase
        .from('courses')
        .select('*', { count: 'exact', head: true })

      // Fetch published courses count
      const { count: publishedCount } = await supabase
        .from('courses')
        .select('*', { count: 'exact', head: true })
        .eq('is_published', true)

      // Fetch enrollments count
      const { count: enrollmentsCount } = await supabase
        .from('enrollments')
        .select('*', { count: 'exact', head: true })

      setStats({
        totalUsers: usersCount || 0,
        totalCourses: coursesCount || 0,
        totalEnrollments: enrollmentsCount || 0,
        publishedCourses: publishedCount || 0
      })
    } catch (error) {
      console.error('Error fetching stats:', error)
    } finally {
      setLoading(false)
    }
  }

  const saveUserSettings = async () => {
    if (!profile?.id) return
    try {
      setSettingsSaving(true)
      const { error } = await (supabase as any)
        .from('user_settings')
        .upsert({
          profile_id: profile.id,
          theme: settingsTheme,
          locale: settingsLocale,
          email_notifications: settingsEmailNotif,
          updated_at: new Date().toISOString()
        }, { onConflict: 'profile_id' })
      if (error) throw error
      toast({ title: 'Paramètres enregistrés' })
      // Apply language immediately
      try {
        await i18n.changeLanguage(settingsLocale)
        if (typeof window !== 'undefined') {
          try { window.localStorage?.setItem('locale', settingsLocale) } catch {}
          if (typeof document !== 'undefined') {
            document.documentElement.lang = settingsLocale
          }
        }
      } catch {}
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setSettingsSaving(false)
    }
  }

  const updateUserRole = async (profileId: string, newRole: 'admin'|'instructor'|'student') => {
    try {
      setRolesSaving((s) => ({ ...s, [profileId]: true }))
      const { error } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', profileId)
      if (error) throw error
      setUsers((prev) => prev.map(u => u.id === profileId ? { ...u, role: newRole } : u))
      toast({ title: 'Rôle mis à jour' })
    } catch (e: any) {
      toast({ title: 'Erreur mise à jour rôle', description: e.message, variant: 'destructive' })
    } finally {
      setRolesSaving((s) => ({ ...s, [profileId]: false }))
    }
  }


  const fetchEnrollments = async () => {
    try {
      setEnrollmentsLoading(true)
      const { data, error } = await supabase
        .from('enrollments')
        .select(`
          id, user_id, course_id, created_at,
          courses:courses!enrollments_course_id_fkey ( id, title )
        `)
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) throw error
      setEnrollments(data || [])
    } catch (e: any) {
      toast({ title: 'Erreur chargement inscriptions', description: e.message, variant: 'destructive' })
    } finally {
      setEnrollmentsLoading(false)
    }
  }

  const fetchUsers = async () => {
    try {
      setUsersLoading(true)
      const { data, error } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email, role, created_at')
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) throw error
      setUsers(data || [])
    } catch (e: any) {
      toast({ title: 'Erreur chargement utilisateurs', description: e.message, variant: 'destructive' })
    } finally {
      setUsersLoading(false)
    }
  }

  const fetchOrders = async () => {
    try {
      setOrdersLoading(true)
      const { data, error } = await (supabase as any)
        .from('orders')
        .select(`
          id, user_id, status, amount, created_at,
          courses:courses!orders_course_id_fkey ( id, title )
        `)
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) throw error
      setOrders(data || [])
    } catch (e: any) {
      toast({ title: 'Erreur chargement commandes', description: e.message, variant: 'destructive' })
    } finally {
      setOrdersLoading(false)
    }
  }

  const fetchCourses = async () => {
    try {
      setCoursesLoading(true)
      const { data, error } = await supabase
        .from('courses')
        .select(`
          id, title, description, thumbnail_url, is_published, instructor_id, duration_hours, category_id,
          profiles!instructor_id(first_name, last_name),
          categories(name)
        `)
        .order('created_at', { ascending: false } as any)
      if (error) throw error
      setCourses(data || [])
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setCoursesLoading(false)
    }
  }

  const filteredCourses = courses.filter((c) => {
    const t = `${c.title} ${c.description ?? ''} ${c.profiles?.first_name ?? ''} ${c.profiles?.last_name ?? ''} ${c.categories?.name ?? ''}`.toLowerCase()
    return t.includes(q.toLowerCase())
  })

  // Split filtered list for the two-column overview
  const draftCourses = useMemo(() => filteredCourses.filter((c) => !c.is_published), [filteredCourses])
  const publishedCourses = useMemo(() => filteredCourses.filter((c) => !!c.is_published), [filteredCourses])

  const onDeleteCourse = async (id: string) => {
    if (!confirm('Supprimer ce cours ? Cette action est irréversible.')) return
    try {
      setDeletingId(id)
      const { error } = await supabase.from('courses').delete().eq('id', id)
      if (error) throw error
      setCourses((prev) => prev.filter((c) => c.id !== id))
      toast({ title: 'Cours supprimé' })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Layout>
      <div className="flex min-h-[calc(100vh-4rem)]">
        <AdminSidebar />
        <div className="flex-1 p-6 lg:p-8 space-y-6">
          {currentTab === 'overview' && (
          <>
          {/* Topbar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-md">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('search.placeholder')}
                className="pl-9"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline">{t('actions.filters')}</Button>
              <Button onClick={() => navigate('/admin/courses/new')}>
                <Plus className="h-4 w-4 mr-2" /> {t('actions.addCourse')}
              </Button>
            </div>
          </div>

          {/* Header */}
          <div className="flex items-center justify-between rounded-xl border bg-gradient-to-r from-indigo-50 via-sky-50 to-emerald-50 p-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold">{t('dashboard.title')}</h1>
              <p className="text-muted-foreground mt-1">{t('dashboard.welcome', { name: `${(profile?.first_name ?? '')} ${(profile?.last_name ?? '')}`.trim() })}</p>
            </div>
            <Button variant="outline" onClick={() => setSearchParams({ tab: 'settings' })}>
              <Settings className="h-4 w-4 mr-2" /> {t('settings.title')}
            </Button>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="border-t-4 border-indigo-500/70">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t('stats.totalUsers.title')}</CardTitle>
                <Users className="h-4 w-4 text-indigo-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{loading ? '...' : stats.totalUsers}</div>
                <p className="text-xs text-muted-foreground">{t('stats.totalUsers.subtitle')}</p>
              </CardContent>
            </Card>

            <Card className="border-t-4 border-sky-500/70">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t('stats.totalCourses.title')}</CardTitle>
                <BookOpen className="h-4 w-4 text-sky-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{loading ? '...' : stats.totalCourses}</div>
                <p className="text-xs text-muted-foreground">{t('stats.totalCourses.subtitle')}</p>
              </CardContent>
            </Card>

            <Card className="border-t-4 border-emerald-500/70">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t('stats.enrollments.title')}</CardTitle>
                <GraduationCap className="h-4 w-4 text-emerald-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{loading ? '...' : stats.totalEnrollments}</div>
                <p className="text-xs text-muted-foreground">{t('stats.enrollments.subtitle')}</p>
              </CardContent>
            </Card>

            <Card className="border-t-4 border-amber-500/70">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t('stats.publishRate.title')}</CardTitle>
                <TrendingUp className="h-4 w-4 text-amber-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {loading ? '...' : stats.totalCourses > 0 ? Math.round((stats.publishedCourses / stats.totalCourses) * 100) : 0}%
                </div>
                <p className="text-xs text-muted-foreground">{t('stats.publishRate.subtitle')}</p>
              </CardContent>
            </Card>
          </div>

          {/* Two columns overview like mockup */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>{t('overview.drafts.title', { count: draftCourses.length })}</CardTitle>
                  <CardDescription>{t('overview.drafts.subtitle')}</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {draftCourses.length === 0 && (
                    <div className="text-sm text-muted-foreground">{t('overview.drafts.empty')}</div>
                  )}
                  {draftCourses.slice(0,6).map((course) => (
                    <div key={course.id} className="flex items-center justify-between rounded border p-3">
                      <div className="min-w-0">
                        <div className="font-medium truncate max-w-[260px]">{course.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {(course.profiles ? `${course.profiles.first_name ?? ''} ${course.profiles.last_name ?? ''}`.trim() : '—') || '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button asChild size="sm" variant="outline"><Link to={`/courses/${course.id}/manage`}><Pencil className="h-3.5 w-3.5 mr-1"/>{t('courses.edit')}</Link></Button>
                        <Button size="sm" variant="destructive" disabled={deletingId===course.id} onClick={() => onDeleteCourse(course.id)}>
                          <Trash2 className="h-3.5 w-3.5 mr-1" />{deletingId===course.id? '...' : t('courses.delete')}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>{t('overview.published.title', { count: publishedCourses.length })}</CardTitle>
                  <CardDescription>{t('overview.published.subtitle')}</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {publishedCourses.length === 0 && (
                    <div className="text-sm text-muted-foreground">{t('overview.published.empty')}</div>
                  )}
                  {publishedCourses.slice(0,6).map((course) => (
                    <div key={course.id} className="flex items-center justify-between rounded border p-3">
                      <div className="min-w-0">
                        <div className="font-medium truncate max-w-[260px]">{course.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {(course.profiles ? `${course.profiles.first_name ?? ''} ${course.profiles.last_name ?? ''}`.trim() : '—') || '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button asChild size="sm" variant="outline"><Link to={`/courses/${course.id}`}><BookOpen className="h-3.5 w-3.5 mr-1"/>{t('common.view')}</Link></Button>
                        <Button asChild size="sm" variant="outline"><Link to={`/courses/${course.id}/manage`}><Pencil className="h-3.5 w-3.5 mr-1"/>{t('courses.manage')}</Link></Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
          </>
          )}

          {/* Main Content Tabs (kept) */}
          <Tabs value={currentTab} onValueChange={(v) => setSearchParams({ tab: v })} className="space-y-4">
            <TabsList className="bg-muted/50 rounded-lg p-1">
              <TabsTrigger value="overview" className="data-[state=active]:bg-white data-[state=active]:text-primary">{t('tabs.overview')}</TabsTrigger>
              <TabsTrigger value="users" className="data-[state=active]:bg-white data-[state=active]:text-primary">{t('tabs.users')}</TabsTrigger>
              <TabsTrigger value="courses" className="data-[state=active]:bg-white data-[state=active]:text-primary">{t('tabs.courses')}</TabsTrigger>
              <TabsTrigger value="analytics" className="data-[state=active]:bg-white data-[state=active]:text-primary">{t('tabs.analytics')}</TabsTrigger>
              <TabsTrigger value="enrollments" className="data-[state=active]:bg-white data-[state=active]:text-primary">{t('tabs.enrollments')}</TabsTrigger>
              <TabsTrigger value="orders" className="data-[state=active]:bg-white data-[state=active]:text-primary">{t('tabs.orders')}</TabsTrigger>
              <TabsTrigger value="settings" className="data-[state=active]:bg-white data-[state=active]:text-primary">{t('tabs.settings')}</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>{t('overview.recentActivity.title')}</CardTitle>
                    <CardDescription>
                      {t('overview.recentActivity.desc')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center space-x-4">
                        <div className="w-2 h-2 bg-primary rounded-full"></div>
                        <div className="flex-1">
                          <p className="text-sm">Nouveau cours créé</p>
                          <p className="text-xs text-muted-foreground">Il y a 2 heures</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="w-2 h-2 bg-success rounded-full"></div>
                        <div className="flex-1">
                          <p className="text-sm">Utilisateur inscrit</p>
                          <p className="text-xs text-muted-foreground">Il y a 4 heures</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="w-2 h-2 bg-warning rounded-full"></div>
                        <div className="flex-1">
                          <p className="text-sm">Cours publié</p>
                          <p className="text-xs text-muted-foreground">Il y a 6 heures</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>{t('overview.quickActions.title')}</CardTitle>
                    <CardDescription>
                      {t('overview.quickActions.desc')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <Button className="w-full justify-start" onClick={() => navigate('/dashboard?tab=users')}>
                      <Users className="h-4 w-4 mr-2" />
                      {t('quickActions.manageUsers')}
                    </Button>
                    <Button variant="outline" className="w-full justify-start" onClick={() => navigate('/admin/courses/new')}>
                      <BookOpen className="h-4 w-4 mr-2" />
                      {t('quickActions.createCourse')}
                    </Button>
                    <Button variant="outline" className="w-full justify-start" onClick={() => navigate('/dashboard?tab=analytics')}>
                      <BarChart3 className="h-4 w-4 mr-2" />
                      {t('quickActions.viewReports')}
                    </Button>
                    <Button variant="outline" className="w-full justify-start">
                      <Settings className="h-4 w-4 mr-2" />
                      {t('quickActions.systemSettings')}
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="users">
              <Card>
                <CardHeader>
                  <CardTitle>{t('users.title')}</CardTitle>
                  <CardDescription>{t('users.subtitle')}</CardDescription>
                </CardHeader>
                <CardContent>
                  {usersLoading ? (
                    <p className="text-muted-foreground">{t('common.loading')}</p>
                  ) : users.length === 0 ? (
                    <p className="text-muted-foreground">{t('users.none')}</p>
                  ) : (
                    <div className="divide-y">
                      {users.map((u) => (
                        <div key={u.id} className="py-3 flex items-center justify-between">
                          <div>
                            <div className="font-medium">{u.first_name || u.last_name ? `${u.first_name ?? ''} ${u.last_name ?? ''}`.trim() : u.email}</div>
                            <div className="text-xs text-muted-foreground">{u.email}</div>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(u.created_at).toLocaleDateString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            

            <TabsContent value="courses" className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-left">
                  <h2 className="text-xl font-semibold">{t('courses.all')}</h2>
                  <p className="text-muted-foreground">{t('courses.searchHelp')}</p>
                </div>
                <Button asChild>
                  <Link to="/admin/courses/new"><Plus className="h-4 w-4 mr-2" /> {t('courses.new')}</Link>
                </Button>
              </div>

              <div className="flex gap-2 items-center">
                <div className="relative w-full max-w-md">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={t('courses.searchPlaceholder')}
                    className="pl-9"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                </div>
                <Button variant="outline" onClick={fetchCourses}>{t('courses.refresh')}</Button>
                <Button variant="outline" asChild>
                  <Link to="/admin/courses">{t('courses.openFullscreen')}</Link>
                </Button>
              </div>

              {coursesLoading ? (
                <div>{t('common.loading')}</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {courses.map((course) => (
                    <Card key={course.id} className="overflow-hidden hover:shadow-md transition-shadow">
                      <CardHeader className="space-y-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="line-clamp-1">{course.title}</CardTitle>
                          <Badge variant={course.is_published ? 'default' : 'secondary'}>
                            {course.is_published ? t('courses.published') : t('courses.draft')}
                          </Badge>
                        </div>
                        <div className="text-sm text-muted-foreground line-clamp-2">{course.description}</div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="aspect-video bg-muted rounded-md overflow-hidden">
                          {course.thumbnail_url ? (
                            <img src={course.thumbnail_url} alt={course.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">{t('courses.noneImage')}</div>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                          <span>
                            {course.profiles ? `${course.profiles.first_name ?? ''} ${course.profiles.last_name ?? ''}`.trim() : '—'}
                          </span>
                          <span>{course.categories?.name ?? '—'}</span>
                        </div>
                        <div className="flex gap-2">
                          <Button asChild variant="outline" className="flex-1">
                            <Link to={`/courses/${course.id}/manage`}>
                              <Pencil className="w-4 h-4 mr-2" /> {t('courses.edit')}
                            </Link>
                          </Button>
                          <Button
                            variant="destructive"
                            className="flex-1"
                            disabled={deletingId === course.id}
                            onClick={() => onDeleteCourse(course.id)}
                          >
                            <Trash2 className="w-4 h-4 mr-2" /> {deletingId === course.id ? t('courses.deleting') : t('courses.delete')}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="analytics">
              <Card>
                <CardHeader>
                  <CardTitle>{t('analytics.title')}</CardTitle>
                  <CardDescription>
                    {t('analytics.subtitle')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    {t('analytics.todo')}
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="enrollments">
              <Card>
                <CardHeader>
                  <CardTitle>{t('enrollments.title')}</CardTitle>
                  <CardDescription>{t('enrollments.subtitle')}</CardDescription>
                </CardHeader>
                <CardContent>
                  {enrollmentsLoading ? (
                    <p className="text-muted-foreground">{t('common.loading')}</p>
                  ) : enrollments.length === 0 ? (
                    <p className="text-muted-foreground">{t('enrollments.none')}</p>
                  ) : (
                    <div className="space-y-3">
                      {enrollments.map((en) => (
                        <div key={en.id} className="border rounded-md p-3 flex items-center justify-between">
                          <div className="min-w-0">
                            <div className="font-medium truncate">{en.courses?.title ?? t('enrollments.unknownCourse')}</div>
                            <div className="text-xs text-muted-foreground truncate">
                              {(en.profiles?.first_name || en.profiles?.last_name) ? `${en.profiles?.first_name ?? ''} ${en.profiles?.last_name ?? ''}`.trim() : (en.profiles?.email ?? t('enrollments.user'))}
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className={cn('text-xs px-2 py-1 rounded-full',
                              en.status === 'active' ? 'bg-emerald-100 text-emerald-700' :
                              en.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                              'bg-slate-200 text-slate-700'
                            )}>{en.status}</span>
                            <div className="text-xs text-muted-foreground">{new Date(en.created_at).toLocaleDateString()}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="orders">
              <Card>
                <CardHeader>
                  <CardTitle>{t('orders.title')}</CardTitle>
                  <CardDescription>{t('orders.subtitle')}</CardDescription>
                </CardHeader>
                <CardContent>
                  {ordersLoading ? (
                    <p className="text-muted-foreground">{t('common.loading')}</p>
                  ) : orders.length === 0 ? (
                    <p className="text-muted-foreground">{t('orders.none')}</p>
                  ) : (
                    <div className="space-y-3">
                      {orders.map((o) => (
                        <div key={o.id} className="border rounded-md p-3 flex items-center justify-between">
                          <div className="min-w-0">
                            <div className="font-medium truncate">
                              {(o.courses?.title ?? t('orders.unknownCourse'))}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">
                              {(o.profiles?.first_name || o.profiles?.last_name) ? `${o.profiles?.first_name ?? ''} ${o.profiles?.last_name ?? ''}`.trim() : (o.profiles?.email ?? t('orders.user'))}
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className={cn('text-xs px-2 py-1 rounded-full',
                              o.status === 'paid' ? 'bg-emerald-100 text-emerald-700' :
                              o.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                              'bg-rose-100 text-rose-700'
                            )}>
                              {o.status}
                            </span>
                            <div className="text-sm font-medium">{(o.amount ?? 0) / 100} €</div>
                            <div className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleDateString()}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="settings">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>{t('settings.roles.title')}</CardTitle>
                    <CardDescription>{t('settings.roles.subtitle')}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {usersLoading ? (
                      <p className="text-muted-foreground">{t('common.loading')}</p>
                    ) : users.length === 0 ? (
                      <p className="text-muted-foreground">{t('users.none')}</p>
                    ) : (
                      <div className="divide-y">
                        {users.map((u) => (
                          <div key={u.id} className="py-3 flex items-center justify-between gap-4">
                            <div className="min-w-0">
                              <div className="font-medium truncate">
                                {u.first_name || u.last_name ? `${u.first_name ?? ''} ${u.last_name ?? ''}`.trim() : u.email}
                              </div>
                              <div className="text-xs text-muted-foreground truncate">{u.email}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              <select
                                className="border rounded px-2 py-1 text-sm"
                                value={u.role}
                                onChange={(e) => updateUserRole(u.id, e.target.value as any)}
                                disabled={!!rolesSaving[u.id]}
                              >
                                <option value="student">{t('roles.student')}</option>
                                <option value="instructor">{t('roles.instructor')}</option>
                                <option value="admin">{t('roles.admin')}</option>
                              </select>
                              <Button size="sm" variant="outline" disabled>
                                {rolesSaving[u.id] ? '...' : t('common.ok')}
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>{t('settings.prefs.title')}</CardTitle>
                    <CardDescription>{t('settings.prefs.subtitle')}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-sm font-medium">{t('settings.theme')}</label>
                      <select className="border rounded px-2 py-1" value={settingsTheme} onChange={(e) => setSettingsTheme(e.target.value as any)}>
                        <option value="system">{t('settings.theme.system')}</option>
                        <option value="light">{t('settings.theme.light')}</option>
                        <option value="dark">{t('settings.theme.dark')}</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm font-medium">{t('settings.language')}</label>
                      <select className="border rounded px-2 py-1" value={settingsLocale} onChange={(e) => setSettingsLocale(e.target.value as any)}>
                        <option value="fr">{t('languages.fr')}</option>
                        <option value="en">{t('languages.en')}</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <input id="emailNotif" type="checkbox" checked={settingsEmailNotif} onChange={(e) => setSettingsEmailNotif(e.target.checked)} />
                      <label htmlFor="emailNotif" className="text-sm">{t('settings.notifications')}</label>
                    </div>
                    <div>
                      <Button onClick={saveUserSettings} disabled={settingsSaving || settingsLoading}>{settingsSaving ? t('common.saving') : t('common.save')}</Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </Layout>
  )
}