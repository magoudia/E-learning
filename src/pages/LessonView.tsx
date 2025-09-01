import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'

interface LessonRow {
  id: string
  title: string
  content: string | null
  video_url: string | null
  duration_minutes: number | null
  module_id: string
  course_id?: string
  course?: { id: string; title: string }
}

export default function LessonView() {
  const { id } = useParams()
  const { profile, user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [lesson, setLesson] = useState<LessonRow | null>(null)
  const [completed, setCompleted] = useState(false)
  const watchSeconds = useRef(0)
  const tickRef = useRef<number | null>(null)
  const [quizId, setQuizId] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      if (!id) return
      setLoading(true)
      const { data: l, error: le } = await supabase
        .from('lessons')
        .select('id, title, content, video_url, duration_minutes, module_id')
        .eq('id', id)
        .single()
      if (le) {
        toast({ title: 'Erreur', description: le.message, variant: 'destructive' })
        setLoading(false)
        return
      }

      let course_id: string | undefined
      let course: { id: string; title: string } | undefined
      if (l?.module_id) {
        const { data: m } = await supabase
          .from('modules')
          .select('course_id')
          .eq('id', l.module_id)
          .single()
        course_id = (m as any)?.course_id
        if (course_id) {
          const { data: c } = await supabase
            .from('courses')
            .select('id, title')
            .eq('id', course_id)
            .single()
          if (c) course = { id: c.id, title: (c as any).title }
        }
      }
      setLesson({ ...(l as any), course_id, course } as any)

      // fetch quiz for this lesson
      const { data: quiz } = await supabase
        .from('quizzes')
        .select('id')
        .eq('lesson_id', id)
        .maybeSingle()
      setQuizId(quiz?.id ?? null)

      if (profile?.id) {
        const { data: prog } = await supabase
          .from('lesson_progress')
          .select('completed, watch_time_seconds')
          .eq('student_id', profile.id)
          .eq('lesson_id', id)
          .maybeSingle()
        setCompleted(!!prog?.completed)
        watchSeconds.current = prog?.watch_time_seconds ?? 0
      }
      setLoading(false)
    }
    load()
  }, [id, profile?.id, toast])

  useEffect(() => {
    if (!user) return
    tickRef.current = window.setInterval(() => {
      watchSeconds.current += 1
    }, 1000)
    return () => {
      if (tickRef.current) window.clearInterval(tickRef.current)
      // persist watch time best-effort
      if (profile?.id && id) {
        supabase.from('lesson_progress').upsert({
          student_id: profile.id,
          lesson_id: id,
          watch_time_seconds: watchSeconds.current,
          completed: completed,
        }, { onConflict: 'student_id,lesson_id' })
      }
    }
  }, [user, profile?.id, id, completed])

  const markCompleted = async () => {
    if (!user) {
      navigate('/auth')
      return
    }
    if (!profile?.id || !id) return
    const { error } = await supabase.from('lesson_progress').upsert({
      student_id: profile.id,
      lesson_id: id,
      watch_time_seconds: watchSeconds.current,
      completed: true,
      completed_at: new Date().toISOString(),
    }, { onConflict: 'student_id,lesson_id' })
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setCompleted(true)
    toast({ title: 'Bravo', description: 'Leçon marquée comme terminée.' })
  }

  if (loading) return (
    <Layout>
      <div className="p-8 max-w-5xl mx-auto">Chargement...</div>
    </Layout>
  )
  if (!lesson) return (
    <Layout>
      <div className="p-8 max-w-5xl mx-auto">Leçon introuvable.</div>
    </Layout>
  )

  return (
    <Layout>
      <div className="p-8 space-y-6 max-w-3xl mx-auto">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{lesson.title}</h1>
          {lesson.course && (
            <Button variant="outline" onClick={() => navigate(`/courses/${lesson.course.id}`)}>
              {lesson.course.title}
            </Button>
          )}
        </div>

        {lesson.video_url && (
          <div className="aspect-video w-full bg-black/5 rounded border overflow-hidden">
            {(() => {
              const toEmbedUrl = (url: string): string => {
                try {
                  const u = new URL(url)
                  const host = u.hostname.toLowerCase()
                  // Vimeo page URL -> embed
                  if (host.includes('vimeo.com') && !host.includes('player.vimeo.com')) {
                    // Match numeric ID possibly after vimeo.com/ or vimeo.com/channels/.../
                    const match = url.match(/vimeo\.com\/(?:.*\/)?(\d+)/)
                    if (match?.[1]) return `https://player.vimeo.com/video/${match[1]}`
                  }
                  // YouTube short and watch URLs -> embed
                  if (host.includes('youtube.com') || host.includes('youtu.be')) {
                    // youtu.be/<id>
                    let id = url.match(/youtu\.be\/([\w-]{6,})/)?.[1]
                    // youtube.com/watch?v=<id>
                    if (!id) id = url.match(/[?&]v=([\w-]{6,})/)?.[1]
                    if (id) return `https://www.youtube.com/embed/${id}`
                  }
                  // Already an embed or other providers
                  return url
                } catch {
                  return url
                }
              }
              const embed = toEmbedUrl(lesson.video_url!)
              return (
                <iframe
                  src={embed}
                  title={lesson.title}
                  className="w-full h-full"
                  allow="autoplay; fullscreen; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="no-referrer-when-downgrade"
                />
              )
            })()}
          </div>
        )}

        {lesson.content && (
          <Card>
            <CardHeader>
              <CardTitle>Contenu</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose max-w-none whitespace-pre-wrap">{lesson.content}</div>
            </CardContent>
          </Card>
        )}

        <div className="flex gap-2">
          <Button onClick={markCompleted} disabled={completed}>{completed ? 'Terminé' : 'Marquer comme terminé'}</Button>
          {profile?.role && (profile.role === 'admin' || profile.role === 'instructor') && (
            <Button variant="outline" onClick={() => navigate(`/lessons/${lesson.id}/quiz`)}>
              {quizId ? 'Gérer le quiz' : 'Créer un quiz'}
            </Button>
          )}
          {quizId && (
            <Button variant="secondary" onClick={() => navigate(`/quiz/${quizId}`)}>
              Passer le quiz
            </Button>
          )}
        </div>
      </div>
    </Layout>
  )
}
