import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/hooks/useAuth'
import Layout from '@/components/Layout'
import { Users, BookOpen, GraduationCap, TrendingUp, Plus, Settings, BarChart3, Pencil, Trash2, Search as SearchIcon } from 'lucide-react'
import { useNavigate, Link } from 'react-router-dom'
import { useToast } from '@/hooks/use-toast'

interface DashboardStats {
  totalUsers: number
  totalCourses: number
  totalEnrollments: number
  publishedCourses: number
}

export default function AdminDashboard() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()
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
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    fetchStats()
    fetchCourses()
  }, [])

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
      <div className="p-8 space-y-8">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Tableau de bord administrateur</h1>
            <p className="text-muted-foreground mt-1">
              Bienvenue {profile?.first_name} {profile?.last_name}
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => navigate('/admin/courses/new')}>
              <Plus className="h-4 w-4 mr-2" />
              Nouveau cours
            </Button>
            <Button variant="outline">
              <Settings className="h-4 w-4 mr-2" />
              Paramètres
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Utilisateurs totaux</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? '...' : stats.totalUsers}</div>
              <p className="text-xs text-muted-foreground">
                Étudiants et instructeurs
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Cours totaux</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? '...' : stats.totalCourses}</div>
              <p className="text-xs text-muted-foreground">
                {stats.publishedCourses} publiés
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Inscriptions</CardTitle>
              <GraduationCap className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? '...' : stats.totalEnrollments}</div>
              <p className="text-xs text-muted-foreground">
                Inscriptions actives
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Taux de publication</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {loading ? '...' : stats.totalCourses > 0 ? Math.round((stats.publishedCourses / stats.totalCourses) * 100) : 0}%
              </div>
              <p className="text-xs text-muted-foreground">
                Cours publiés
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview">Vue d'ensemble</TabsTrigger>
            <TabsTrigger value="users">Utilisateurs</TabsTrigger>
            <TabsTrigger value="courses">Cours</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Activité récente</CardTitle>
                  <CardDescription>
                    Dernières actions sur la plateforme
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
                  <CardTitle>Actions rapides</CardTitle>
                  <CardDescription>
                    Raccourcis pour les tâches courantes
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button className="w-full justify-start" onClick={() => navigate('/admin/users')}>
                    <Users className="h-4 w-4 mr-2" />
                    Gérer les utilisateurs
                  </Button>
                  <Button variant="outline" className="w-full justify-start" onClick={() => navigate('/admin/courses/new')}>
                    <BookOpen className="h-4 w-4 mr-2" />
                    Créer un cours
                  </Button>
                  <Button variant="outline" className="w-full justify-start">
                    <BarChart3 className="h-4 w-4 mr-2" />
                    Voir les rapports
                  </Button>
                  <Button variant="outline" className="w-full justify-start">
                    <Settings className="h-4 w-4 mr-2" />
                    Paramètres système
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle>Gestion des utilisateurs</CardTitle>
                <CardDescription>
                  Gérez les comptes utilisateurs de la plateforme
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Interface de gestion des utilisateurs à implémenter...
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="courses" className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-left">
                <h2 className="text-xl font-semibold">Tous les cours</h2>
                <p className="text-muted-foreground">Rechercher, modifier ou supprimer</p>
              </div>
              <Button asChild>
                <Link to="/admin/courses/new"><Plus className="h-4 w-4 mr-2" /> Nouveau cours</Link>
              </Button>
            </div>

            <div className="flex gap-2 items-center">
              <div className="relative w-full max-w-md">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher par titre, formateur, catégorie..."
                  className="pl-9"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <Button variant="outline" onClick={fetchCourses}>Rafraîchir</Button>
              <Button variant="outline" asChild>
                <Link to="/admin/courses">Ouvrir en plein écran</Link>
              </Button>
            </div>

            {coursesLoading ? (
              <div>Chargement...</div>
            ) : filteredCourses.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-muted-foreground">Aucun cours.</CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredCourses.map((course) => (
                  <Card key={course.id} className="overflow-hidden hover:shadow-md transition-shadow">
                    <CardHeader className="space-y-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="line-clamp-1">{course.title}</CardTitle>
                        <Badge variant={course.is_published ? 'default' : 'secondary'}>
                          {course.is_published ? 'Publié' : 'Brouillon'}
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground line-clamp-2">{course.description}</div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="aspect-video bg-muted rounded-md overflow-hidden">
                        {course.thumbnail_url ? (
                          <img src={course.thumbnail_url} alt={course.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">Aucune image</div>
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
                            <Pencil className="w-4 h-4 mr-2" /> Modifier
                          </Link>
                        </Button>
                        <Button
                          variant="destructive"
                          className="flex-1"
                          disabled={deletingId === course.id}
                          onClick={() => onDeleteCourse(course.id)}
                        >
                          <Trash2 className="w-4 h-4 mr-2" /> {deletingId === course.id ? 'Suppression...' : 'Supprimer'}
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
                <CardTitle>Analytics</CardTitle>
                <CardDescription>
                  Statistiques détaillées de la plateforme
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Tableaux de bord analytiques à implémenter...
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  )
}