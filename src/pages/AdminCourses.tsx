import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Layout from '@/components/Layout'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/use-toast'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Search, Pencil, Trash2, Plus } from 'lucide-react'

interface CourseRow {
  id: string
  title: string
  description: string | null
  thumbnail_url: string | null
  is_published: boolean
  instructor_id: string | null
  duration_hours: number | null
  category_id: string | null
  profiles?: { first_name: string | null; last_name: string | null }
  categories?: { name: string | null }
}

export default function AdminCourses() {
  const { profile } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [courses, setCourses] = useState<CourseRow[]>([])
  const [q, setQ] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    if (profile && profile.role !== 'admin') {
      navigate('/')
      return
    }
    fetchCourses()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id])

  const fetchCourses = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('courses')
        .select(`
          id, title, description, thumbnail_url, is_published, instructor_id, duration_hours, category_id,
          profiles!instructor_id(first_name, last_name),
          categories(name)
        `)
        .order('created_at', { ascending: false } as any)
      if (error) throw error
      setCourses((data as unknown as CourseRow[]) || [])
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  const filtered = courses.filter(c => {
    const t = `${c.title} ${c.description ?? ''} ${c.profiles?.first_name ?? ''} ${c.profiles?.last_name ?? ''} ${c.categories?.name ?? ''}`.toLowerCase()
    return t.includes(q.toLowerCase())
  })

  const onDelete = async (id: string) => {
    if (!confirm('Supprimer ce cours ? Cette action est irréversible.')) return
    try {
      setDeletingId(id)
      const { error } = await supabase.from('courses').delete().eq('id', id)
      if (error) throw error
      toast({ title: 'Cours supprimé' })
      setCourses(prev => prev.filter(c => c.id !== id))
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Layout>
      <div className="p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Gérer les cours</h1>
            <p className="text-muted-foreground">Liste complète des cours avec actions d'administration</p>
          </div>
          <Button asChild className="bg-brand-gradient text-white">
            <Link to="/admin/courses/new">
              <Plus className="w-4 h-4 mr-2" /> Nouveau cours
            </Link>
          </Button>
        </div>

        <div className="flex gap-2 items-center">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher par titre, formateur, catégorie..."
              className="pl-9"
              value={q}
              onChange={e => setQ(e.target.value)}
            />
          </div>
          <Button variant="outline" onClick={fetchCourses}>Rafraîchir</Button>
        </div>

        {loading ? (
          <div>Chargement...</div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-muted-foreground">Aucun cours.</CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(course => (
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
                      // eslint-disable-next-line @next/next/no-img-element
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
                      onClick={() => onDelete(course.id)}
                    >
                      <Trash2 className="w-4 h-4 mr-2" /> {deletingId === course.id ? 'Suppression...' : 'Supprimer'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  )
}
