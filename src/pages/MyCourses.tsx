import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

interface EnrolledCourse {
  id: string
  title: string
  thumbnail_url: string | null
  level: string | null
  price: number | null
  progress?: number
}

export default function MyCourses() {
  const { user, profile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [courses, setCourses] = useState<EnrolledCourse[]>([])

  useEffect(() => {
    const load = async () => {
      if (!profile?.id) return
      setLoading(true)
      const { data } = await supabase
        .from('enrollments')
        .select(`
          courses:courses!enrollments_course_id_fkey ( id, title, thumbnail_url, level, price )
        `)
        .eq('user_id', profile.id)
        .order('enrolled_at', { ascending: false })
      const mapped = (data || []).map((row: any) => ({
        id: row.courses.id,
        title: row.courses.title,
        thumbnail_url: row.courses.thumbnail_url ?? null,
        level: row.courses.level ?? null,
        price: row.courses.price ?? null,
      }))
      try {
        const courseIds = mapped.map(c => c.id)
        if (courseIds.length) {
          // Récupérer toutes les leçons pour ces cours
          const { data: lessonRows } = await supabase
            .from('lessons')
            .select('id, module_id, modules!inner(course_id)')
            .in('modules.course_id', courseIds)

          const courseToLessons = new Map<string, string[]>()
          const allLessonIds: string[] = []
          ;(lessonRows || []).forEach((lr: any) => {
            const cid = lr.modules?.course_id as string | undefined
            const lid = lr.id as string
            if (!cid || !lid) return
            if (!courseToLessons.has(cid)) courseToLessons.set(cid, [])
            courseToLessons.get(cid)!.push(lid)
            allLessonIds.push(lid)
          })

          let completedByLesson = new Set<string>()
          if (allLessonIds.length) {
            const { data: prog } = await supabase
              .from('lesson_progress')
              .select('lesson_id, completed')
              .eq('student_id', profile.id)
              .in('lesson_id', allLessonIds)
            completedByLesson = new Set((prog || []).filter((p: any) => p.completed).map((p: any) => p.lesson_id as string))
          }

          const withProgress = mapped.map(c => {
            const lids = courseToLessons.get(c.id) || []
            const total = lids.length
            const done = lids.reduce((acc, lid) => acc + (completedByLesson.has(lid) ? 1 : 0), 0)
            const pct = total > 0 ? Math.round((done / total) * 100) : 0
            return { ...c, progress: pct }
          })
          setCourses(withProgress)
        } else {
          setCourses(mapped)
        }
      } catch {
        setCourses(mapped)
      }
      setLoading(false)
    }
    load()
  }, [profile?.id])

  if (!user) {
    return (
      <Layout>
        <div className="p-8 max-w-5xl mx-auto">Veuillez vous connecter.</div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="p-8 space-y-6 max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold">Mes cours</h1>
        {loading ? (
          <p>Chargement...</p>
        ) : courses.length === 0 ? (
          <p>Vous n'êtes inscrit à aucun cours.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map(c => (
              <Card key={c.id} className="overflow-hidden">
                {c.thumbnail_url ? (
                  <img src={c.thumbnail_url} alt={c.title} className="w-full h-40 object-cover" />
                ) : (
                  <div className="w-full h-40 bg-muted" />
                )}
                <CardHeader>
                  <CardTitle className="line-clamp-2">{c.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between mb-3">
                    <div className="space-x-2">
                      {c.level && <Badge variant="secondary">{c.level}</Badge>}
                      {typeof c.price === 'number' && <Badge>{c.price} FCFA</Badge>}
                    </div>
                    <Link to={`/courses/${c.id}`} className="text-primary underline">Continuer</Link>
                  </div>
                  <div>
                    <div className="h-2 w-full rounded bg-muted overflow-hidden">
                      <div
                        className="h-full bg-primary"
                        style={{ width: `${Math.min(Math.max(c.progress ?? 0, 0), 100)}%` }}
                      />
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">{c.progress ?? 0}% complété</div>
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
