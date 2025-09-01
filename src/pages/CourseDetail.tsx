import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { Lock } from 'lucide-react'

interface Lesson { id: string; title: string; duration_minutes: number | null; is_free: boolean | null; order_index: number }
interface Module { id: string; title: string; description: string | null; order_index: number; lessons: Lesson[] }
interface Course {
  id: string
  title: string
  description: string | null
  thumbnail_url: string | null
  price: number | null
  level: string | null
  is_published: boolean | null
  instructor_id: string
  instructor?: { id: string; first_name: string | null; last_name: string | null; email: string }
  category?: { id: string; name: string } | null
  modules: Module[]
}

export default function CourseDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile, user } = useAuth()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [course, setCourse] = useState<Course | null>(null)
  const [enrolling, setEnrolling] = useState(false)
  const [isEnrolled, setIsEnrolled] = useState(false)

  const isOwnerOrAdmin = useMemo(() => {
    if (!course || !profile) return false
    return profile.role === 'admin' || course.instructor_id === profile.id
  }, [course, profile])

  useEffect(() => {
    const load = async () => {
      if (!id) return
      try {
        setLoading(true)
        const { data, error } = await supabase
          .from('courses')
          .select(`
            id, title, description, thumbnail_url, price, level, is_published, instructor_id,
            profiles:instructor_id ( id, first_name, last_name, email ),
            categories:category_id ( id, name ),
            modules ( id, title, description, order_index, lessons ( id, title, duration_minutes, is_free, order_index ) )
          `)
          .eq('id', id)
          .single()
        if (error) throw error

        const mapped: Course = {
          id: data.id,
          title: data.title,
          description: (data as any).description ?? null,
          thumbnail_url: (data as any).thumbnail_url ?? null,
          price: (data as any).price ?? null,
          level: (data as any).level ?? null,
          is_published: (data as any).is_published ?? null,
          instructor_id: (data as any).instructor_id,
          instructor: (data as any).profiles ? {
            id: (data as any).profiles.id,
            first_name: (data as any).profiles.first_name,
            last_name: (data as any).profiles.last_name,
            email: (data as any).profiles.email,
          } : undefined,
          category: (data as any).categories ? {
            id: (data as any).categories.id,
            name: (data as any).categories.name,
          } : null,
          modules: ((data as any).modules || []).sort((a: any,b: any)=>a.order_index-b.order_index).map((m: any) => ({
            id: m.id,
            title: m.title,
            description: m.description ?? null,
            order_index: m.order_index,
            lessons: (m.lessons || []).sort((a: any,b: any)=>a.order_index-b.order_index).map((l: any) => ({
              id: l.id,
              title: l.title,
              duration_minutes: l.duration_minutes ?? null,
              is_free: l.is_free ?? null,
              order_index: l.order_index,
            }))
          }))
        }
        setCourse(mapped)

        if (profile?.id) {
          const { data: enr } = await supabase
            .from('enrollments')
            .select('id')
            .eq('student_id', profile.id)
            .eq('course_id', data.id)
            .limit(1)
            .maybeSingle()
          setIsEnrolled(!!enr)
        }
      } catch (e: any) {
        toast({ title: 'Erreur', description: e.message ?? 'Impossible de charger le cours', variant: 'destructive' })
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id, profile?.id, toast])

  const handleEnroll = async () => {
    if (!user) {
      navigate('/auth')
      return
    }
    if (!profile?.id || !course?.id) return
    // Si le cours est payant, redirige vers le checkout (mode démo)
    if (typeof course.price === 'number' && course.price > 0) {
      navigate(`/checkout?courseId=${course.id}&price=${course.price}`)
      return
    }
    // Sinon, inscription directe (cours gratuit)
    try {
      setEnrolling(true)
      const { error } = await supabase.from('enrollments').insert({
        student_id: profile.id,
        course_id: course.id,
      })
      if (error) throw error
      setIsEnrolled(true)
      toast({ title: 'Inscription réussie', description: 'Vous êtes inscrit à ce cours.' })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message ?? 'Inscription impossible', variant: 'destructive' })
    } finally {
      setEnrolling(false)
    }
  }

  if (loading) return (
    <Layout>
      <div className="p-8 max-w-5xl mx-auto">Chargement...</div>
    </Layout>
  )

  if (!course) return (
    <Layout>
      <div className="p-8 max-w-5xl mx-auto">Cours introuvable.</div>
    </Layout>
  )

  return (
    <Layout>
      <div className="p-8 space-y-8 max-w-5xl mx-auto">
        <div className="space-y-4">
          <h1 className="text-3xl font-bold">{course.title}</h1>
          <div className="flex gap-2 items-center">
            {course.level && <Badge variant="secondary">{course.level}</Badge>}
            {typeof course.price === 'number' && <Badge>{course.price} FCFA</Badge>}
            {course.is_published ? <Badge variant="secondary">Publié</Badge> : <Badge variant="outline">Brouillon</Badge>}
          </div>
          <div className="flex gap-2">
            {!isEnrolled ? (
              <Button onClick={handleEnroll} disabled={enrolling}>{enrolling ? 'Inscription...' : (typeof course.price === 'number' && course.price > 0 ? 'Acheter' : "S'inscrire")}</Button>
            ) : (
              <Button asChild>
                <Link to={`/me/courses`}>Continuer</Link>
              </Button>
            )}
            {isOwnerOrAdmin && (
              <Button variant="outline" onClick={() => navigate(`/courses/${id}/manage`)}>Gérer</Button>
            )}
          </div>
        </div>

        {course.description && (
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap">{course.description}</p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Programme</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {course.modules.length === 0 && <p>Aucun module pour le moment.</p>}
            <div className="overflow-x-auto border rounded">
              <table className="min-w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left px-3 py-2">Module</th>
                    <th className="text-left px-3 py-2">Leçon</th>
                    <th className="text-left px-3 py-2">Durée</th>
                    <th className="text-left px-3 py-2">Accès</th>
                  </tr>
                </thead>
                <tbody>
                  {course.modules.map((m) => (
                    <>
                      {m.lessons.length === 0 ? (
                        <tr key={`${m.id}-empty`} className="border-t">
                          <td className="px-3 py-2 align-top font-medium">{m.title}</td>
                          <td className="px-3 py-2 text-muted-foreground" colSpan={3}>Aucune leçon</td>
                        </tr>
                      ) : (
                        m.lessons.map((l, idx) => (
                          <tr key={l.id} className="border-t">
                            {idx === 0 && (
                              <td className="px-3 py-2 align-top font-medium" rowSpan={m.lessons.length}>
                                <div className="space-y-1">
                                  <div>{m.title}</div>
                                  {m.description && <div className="text-xs text-muted-foreground max-w-sm">{m.description}</div>}
                                </div>
                              </td>
                            )}
                            <td className="px-3 py-2">
                              {isEnrolled ? (
                                <Link className="text-primary hover:underline" to={`/lessons/${l.id}`}>{l.title}</Link>
                              ) : (
                                <span className="text-foreground/70 flex items-center gap-1"><Lock className="h-3.5 w-3.5" /> {l.title}</span>
                              )}
                            </td>
                            <td className="px-3 py-2">{l.duration_minutes ?? 0} min</td>
                            <td className="px-3 py-2">{isEnrolled ? 'Disponible' : 'Inscription requise'}</td>
                          </tr>
                        ))
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="text-sm text-muted-foreground flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <span className="font-medium">Instructeur: </span>
                {course.instructor ? (
                  <>{`${course.instructor.first_name ?? ''} ${course.instructor.last_name ?? ''}`.trim() || course.instructor.email}</>
                ) : (
                  '—'
                )}
              </div>
              <div>
                <span className="font-medium">Catégorie: </span>
                {course.category?.name ?? '—'}
              </div>
            </div>
          </CardContent>
        </Card>

        <div>
          <Card>
            <CardHeader>
              <CardTitle>Illustration</CardTitle>
            </CardHeader>
            <CardContent>
              {course.thumbnail_url ? (
                <img src={course.thumbnail_url} alt={course.title} className="w-full max-h-[380px] object-cover rounded border" />
              ) : (
                <div className="w-full h-48 bg-muted rounded" />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  )
}
