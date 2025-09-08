import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { CheckCircle2, Lock, FileText } from 'lucide-react'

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
  const [courseTitle, setCourseTitle] = useState<string>('')
  const [courseId, setCourseId] = useState<string>('')
  const [courseLevel, setCourseLevel] = useState<string | null>(null)
  const [courseCategory, setCourseCategory] = useState<string | null>(null)
  const [coursePrice, setCoursePrice] = useState<number | null>(null)
  const [modules, setModules] = useState<Array<{ id: string; title: string; description: string | null; lessons: Array<{ id: string; title: string; duration_minutes: number | null }> }>>([])
  const [orderedLessons, setOrderedLessons] = useState<string[]>([])
  const [lessonIndex, setLessonIndex] = useState<number>(0)
  const [totalLessons, setTotalLessons] = useState<number>(0)
  const [completedCount, setCompletedCount] = useState<number>(0)
  const [studentsCount, setStudentsCount] = useState<number>(0)
  const [ratingAvg, setRatingAvg] = useState<number | null>(null)
  const [totalDurationMinutes, setTotalDurationMinutes] = useState<number>(0)
  const [completedIds, setCompletedIds] = useState<string[]>([])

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
            .select('id, title, level, price, categories:category_id(name)')
            .eq('id', course_id)
            .single()
          if (c) {
            course = { id: c.id, title: (c as any).title }
            setCourseTitle((c as any).title || '')
            setCourseId((c as any).id || '')
            setCourseLevel((c as any).level ?? null)
            setCourseCategory((c as any).categories?.name ?? null)
            setCoursePrice((c as any).price ?? null)
          }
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

      // Charger la structure du cours (modules + leçons) pour index et navigation
      if (course_id) {
        const { data: struct } = await supabase
          .from('modules')
          .select('id, title, description, order_index, lessons(id, title, duration_minutes, order_index)')
          .eq('course_id', course_id)
        const sorted = (struct || []).sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0)).map((m: any) => ({
          id: m.id,
          title: m.title,
          description: m.description ?? null,
          lessons: (m.lessons || []).sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0)).map((l: any) => ({ id: l.id, title: l.title, duration_minutes: l.duration_minutes ?? null }))
        }))
        setModules(sorted)
        const flat = sorted.flatMap(m => m.lessons.map(l => l.id))
        setOrderedLessons(flat)
        setTotalLessons(flat.length)
        const idx = flat.findIndex(lid => lid === id)
        setLessonIndex(idx >= 0 ? idx : 0)

        // Durée totale
        const mins = sorted.flatMap(m => m.lessons).reduce((acc, l) => acc + (l.duration_minutes ?? 0), 0)
        setTotalDurationMinutes(mins)

        // Étudiants inscrits
        try {
          const { count } = await supabase.from('enrollments').select('id', { count: 'exact', head: true }).eq('course_id', course_id)
          setStudentsCount(typeof count === 'number' ? count : 0)
        } catch { setStudentsCount(0) }

        // Note moyenne (si table non typée)
        try {
          const [{ data: ratings } ] = await Promise.all([
            (supabase as any).from('course_reviews').select('rating').eq('course_id', course_id).limit(1000),
          ])
          if (ratings && ratings.length > 0) {
            const avg = ratings.reduce((acc: number, r: any) => acc + (r.rating || 0), 0) / ratings.length
            setRatingAvg(Number.isFinite(avg) ? Math.round(avg * 10) / 10 : null)
          } else setRatingAvg(null)
        } catch { setRatingAvg(null) }
      }

      if (profile?.id) {
        const { data: prog } = await supabase
          .from('lesson_progress')
          .select('completed, watch_time_seconds')
          .eq('student_id', profile.id)
          .eq('lesson_id', id)
          .maybeSingle()
        setCompleted(!!prog?.completed)
        watchSeconds.current = prog?.watch_time_seconds ?? 0

        // Progression globale (nb leçons terminées)
        if (modules.length > 0 || course_id) {
          const flatIds = (modules.length > 0 ? modules.flatMap(m => m.lessons.map(l => l.id)) : [])
          const list = (flatIds.length > 0 ? flatIds : [])
          if (list.length > 0) {
            const { data: allProg } = await supabase
              .from('lesson_progress')
              .select('lesson_id, completed')
              .eq('student_id', profile.id)
              .in('lesson_id', list)
            const doneIds = (allProg || []).filter((p: any) => p.completed).map((p: any) => p.lesson_id as string)
            const done = doneIds.length
            setCompletedCount(done)
            setCompletedIds(doneIds)
          }
        }
      }
      // Enregistrer la visite de la leçon (last_visited_at)
      if (profile?.id) {
        await supabase.from('lesson_progress').upsert({
          student_id: profile.id,
          lesson_id: id,
          last_visited_at: new Date().toISOString(),
        }, { onConflict: 'student_id,lesson_id' })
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

  const prevLessonId = useMemo(() => (lessonIndex > 0 ? orderedLessons[lessonIndex - 1] : null), [lessonIndex, orderedLessons])
  const nextLessonId = useMemo(() => (lessonIndex + 1 < orderedLessons.length ? orderedLessons[lessonIndex + 1] : null), [lessonIndex, orderedLessons])
  const pct = useMemo(() => (totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0), [completedCount, totalLessons])
  const completedSet = useMemo(() => new Set(completedIds), [completedIds])
  const fmtDuration = (mins?: number | null) => {
    const m = mins ?? 0
    const h = Math.floor(m / 60)
    const mm = m % 60
    if (h > 0 && mm > 0) return `${h}h ${mm}min`
    if (h > 0) return `${h}h`
    return `${mm}min`
  }
  const isPremium = typeof coursePrice === 'number' && coursePrice > 0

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
      <div className="p-8 space-y-6 max-w-6xl mx-auto">
        {/* En-tête / Navigation */}
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <Link to={`/courses/${courseId}`} className="text-sm text-primary hover:underline">← Retour au cours</Link>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold">{courseTitle}</h2>
              {courseLevel && <Badge variant="secondary">{courseLevel}</Badge>}
              {isPremium && <Badge>Premium</Badge>}
              {courseCategory && <Badge variant="outline">{courseCategory}</Badge>}
            </div>
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground flex flex-wrap items-center gap-3">
                <span>Leçon {lessonIndex + 1} sur {totalLessons}</span>
                <span>{completedCount}/{totalLessons} leçons terminées</span>
                <span>{pct}%</span>
              </div>
              <Progress value={pct} className="h-2 w-full max-w-[420px]" />
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-semibold">{lesson.title}</div>
            <div className="text-sm text-muted-foreground">{fmtDuration(lesson.duration_minutes)}</div>
          </div>
        </div>

        {/* Carte principale de la leçon */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">{lesson.title}</CardTitle>
                <div className="text-sm text-muted-foreground">{fmtDuration(lesson.duration_minutes)}</div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" disabled={!prevLessonId} onClick={() => prevLessonId && navigate(`/lessons/${prevLessonId}`)}>← Précédent</Button>
                <Button variant="ghost" disabled={!nextLessonId} onClick={() => nextLessonId && navigate(`/lessons/${nextLessonId}`)}>Suivant →</Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {lesson.content && (
              <div className="prose max-w-none whitespace-pre-wrap">{lesson.content}</div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-8 space-y-4">
                {lesson.video_url && (
                  <div className="aspect-video relative w-full bg-black/5 rounded border overflow-hidden">
                    {(() => {
                      const toEmbedUrl = (url: string): string => {
                        try {
                          const u = new URL(url)
                          const host = u.hostname.toLowerCase()
                          if (host.includes('vimeo.com') && !host.includes('player.vimeo.com')) {
                            const match = url.match(/vimeo\.com\/(?:.*\/)?(\d+)/)
                            if (match?.[1]) return `https://player.vimeo.com/video/${match[1]}`
                          }
                          if (host.includes('youtube.com') || host.includes('youtu.be')) {
                            let id = url.match(/youtu\.be\/([\w-]{6,})/)?.[1]
                            if (!id) id = url.match(/[?&]v=([\w-]{6,})/)?.[1]
                            if (id) return `https://www.youtube.com/embed/${id}`
                          }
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
                          className="absolute inset-0 w-full h-full block border-0"
                          allow="autoplay; fullscreen; picture-in-picture"
                          allowFullScreen
                          referrerPolicy="no-referrer-when-downgrade"
                        />
                      )
                    })()}
                  </div>
                )}

                <div>
                  <Button onClick={markCompleted} disabled={completed} className="w-full bg-green-600 hover:bg-green-700">
                    {completed ? 'Terminé' : 'Marquer comme terminé'}
                  </Button>
                </div>
              </div>

              <aside className="md:col-span-4 space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Informations du cours</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm space-y-2">
                    <div><span className="text-muted-foreground">Catégorie</span><div>{courseCategory ?? '—'}</div></div>
                    <div><span className="text-muted-foreground">Durée totale</span><div>{fmtDuration(totalDurationMinutes)}</div></div>
                    <div><span className="text-muted-foreground">Étudiants inscrits</span><div>{studentsCount.toLocaleString('fr-FR')}</div></div>
                    <div><span className="text-muted-foreground">Note moyenne</span><div>{ratingAvg !== null ? `${ratingAvg.toFixed(1)}/5` : '—'}</div></div>
                    <div><span className="text-muted-foreground">Niveau</span><div>{courseLevel ?? '—'}</div></div>
                    <div><span className="text-muted-foreground">Offre</span><div>{isPremium ? 'Premium' : 'Gratuit'}</div></div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Contenu du cours</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="text-sm text-muted-foreground">
                      {modules.length} modules • {totalLessons} leçons
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                        <span>{completedCount}/{totalLessons} leçons</span>
                        <span>{pct}%</span>
                      </div>
                      <Progress value={pct} className="h-2" />
                    </div>
                    <div className="space-y-4">
                      {modules.map((m) => {
                        const total = m.lessons.length
                        const done = m.lessons.reduce((acc, l) => acc + (completedSet.has(l.id) ? 1 : 0), 0)
                        const mpct = total > 0 ? Math.round((done / total) * 100) : 0
                        return (
                          <div key={m.id} className="rounded border p-3">
                            <div className="flex items-center justify-between">
                              <div className="font-medium">{m.title}</div>
                              <div className="text-xs text-muted-foreground">{done}/{total} leçons</div>
                            </div>
                            {m.description && <div className="text-sm text-muted-foreground mt-1">{m.description}</div>}
                            <div className="mt-2">
                              <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                                <span></span>
                                <span>{mpct}%</span>
                              </div>
                              <Progress value={mpct} className="h-1.5" />
                            </div>
                            {/* Liste des leçons */}
                            <ul className="mt-3 divide-y">
                              {m.lessons.map((l) => {
                                const isDone = completedSet.has(l.id)
                                return (
                                  <li key={l.id} className="py-2 flex items-center justify-between">
                                    <Link to={`/lessons/${l.id}`} className={`flex items-center gap-2 hover:underline ${isDone ? 'text-foreground' : 'text-foreground/90'}`}>
                                      {isDone ? (
                                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                                      ) : (
                                        <FileText className="h-4 w-4 text-muted-foreground" />
                                      )}
                                      <span className="line-clamp-1">{l.title}</span>
                                    </Link>
                                    <span className="text-xs text-muted-foreground ml-2">{(l.duration_minutes ?? 0)} min</span>
                                  </li>
                                )
                              })}
                            </ul>
                          </div>
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>

                {quizId && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Quiz de la leçon</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Button
                        className="w-full"
                        variant="secondary"
                        onClick={() => navigate(`/quiz/${quizId}`)}
                        disabled={!completed}
                        title={!completed ? 'Terminez d\'abord la leçon pour accéder au quiz' : undefined}
                      >
                        Passer le quiz
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </aside>
            </div>
          </CardContent>
        </Card>
        {/* plus de grille en bas: déplacée à côté de la vidéo */}
      </div>
    </Layout>
  )
}
