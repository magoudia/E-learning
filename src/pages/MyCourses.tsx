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
          courses:course_id ( id, title, thumbnail_url, level, price )
        `)
        .eq('student_id', profile.id)
        .order('enrolled_at', { ascending: false })
      const mapped = (data || []).map((row: any) => ({
        id: row.courses.id,
        title: row.courses.title,
        thumbnail_url: row.courses.thumbnail_url ?? null,
        level: row.courses.level ?? null,
        price: row.courses.price ?? null,
      }))
      setCourses(mapped)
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
                <CardContent className="flex items-center justify-between">
                  <div className="space-x-2">
                    {c.level && <Badge variant="secondary">{c.level}</Badge>}
                    {typeof c.price === 'number' && <Badge>{c.price} FCFA</Badge>}
                  </div>
                  <Link to={`/courses/${c.id}`} className="text-primary underline">Ouvrir</Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  )
}
