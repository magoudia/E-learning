import { Fragment, useEffect, useMemo, useState } from 'react'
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
interface Module { id: string; title: string; description: string | null; order_index: number; start_date?: string | null; end_date?: string | null; lessons: Lesson[] }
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
  const [resumeLessonId, setResumeLessonId] = useState<string | null>(null)
  const [courseProgress, setCourseProgress] = useState<number>(0)
  const [moduleUnlocked, setModuleUnlocked] = useState<boolean[]>([])
  const [studentsCount, setStudentsCount] = useState<number>(0)
  const [totalDurationMinutes, setTotalDurationMinutes] = useState<number>(0)
  const [totalLessons, setTotalLessons] = useState<number>(0)
  const [ratingAvg, setRatingAvg] = useState<number | null>(null)
  const [reviewsCount, setReviewsCount] = useState<number>(0)
  const [reviewsPage, setReviewsPage] = useState<number>(1)
  const pageSize = 5
  const [reviews, setReviews] = useState<any[]>([])
  const [myReview, setMyReview] = useState<{ rating: number; comment: string } | null>(null)
  const [ratingInput, setRatingInput] = useState<number>(0)
  const [commentInput, setCommentInput] = useState<string>('')
  const [submittingReview, setSubmittingReview] = useState<boolean>(false)

  const isOwnerOrAdmin = useMemo(() => {
    if (!course || !profile) return false
    return profile.role === 'admin' || course.instructor_id === profile.id
  }, [course, profile])

  const isStaff = useMemo(() => {
    return profile?.role === 'admin' || profile?.role === 'instructor'
  }, [profile?.role])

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
            modules ( id, title, description, order_index, start_date, end_date, lessons ( id, title, duration_minutes, is_free, order_index ) )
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
            start_date: m.start_date ?? null,
            end_date: m.end_date ?? null,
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

        // Calculs de durée totale et nb leçons
        const allLessons = mapped.modules.flatMap(m => m.lessons)
        const minutes = allLessons.reduce((acc, l) => acc + (l.duration_minutes ?? 0), 0)
        setTotalDurationMinutes(minutes)
        setTotalLessons(allLessons.length)

        // Compter le nombre d'étudiants inscrits à ce cours (public)
        try {
          const { count } = await supabase
            .from('enrollments')
            .select('id', { count: 'exact', head: true })
            .eq('course_id', data.id)
          setStudentsCount(typeof count === 'number' ? count : 0)
        } catch {
          setStudentsCount(0)
        }

        // Charger les avis pour calcul de la note moyenne et du nombre d'avis (public)
        try {
          const [{ count: rCount }, { data: ratings } ] = await Promise.all([
            (supabase as any).from('course_reviews').select('id', { count: 'exact', head: true }).eq('course_id', data.id),
            (supabase as any).from('course_reviews').select('rating').eq('course_id', data.id).limit(1000),
          ])
          setReviewsCount(typeof rCount === 'number' ? rCount : 0)
          if (ratings && ratings.length > 0) {
            const avg = ratings.reduce((acc: number, r: any) => acc + (r.rating || 0), 0) / ratings.length
            setRatingAvg(Number.isFinite(avg) ? Math.round(avg * 10) / 10 : null)
          } else {
            setRatingAvg(null)
          }
        } catch {
          setRatingAvg(null)
          setReviewsCount(0)
        }

        if (profile?.id) {
          const { data: enr } = await supabase
            .from('enrollments')
            .select('id')
            .eq('user_id', profile.id)
            .eq('course_id', data.id)
            .limit(1)
            .maybeSingle()
          setIsEnrolled(!!enr)

          // Calculer la leçon à reprendre si inscrit (sans dépendre de last_visited_at)
          try {
            const allLessonIds: string[] = mapped.modules.flatMap(m => m.lessons.map(l => l.id))
            if (allLessonIds.length) {
              const { data: progress } = await supabase
                .from('lesson_progress')
                .select('lesson_id, completed, watch_time_seconds')
                .eq('student_id', profile.id)
                .in('lesson_id', allLessonIds)
              const progById = new Map<string, { completed?: boolean; watch_time_seconds?: number }>()
              ;(progress || []).forEach((p: any) => progById.set(p.lesson_id, { completed: p.completed, watch_time_seconds: p.watch_time_seconds }))
              // 1) Leçon non terminée avec le plus de temps visionné
              let candidate: string | null = null
              let maxWatch = -1
              for (const lid of allLessonIds) {
                const p = progById.get(lid)
                if (p && !p.completed && typeof p.watch_time_seconds === 'number' && p.watch_time_seconds > maxWatch) {
                  maxWatch = p.watch_time_seconds
                  candidate = lid
                }
              }
              if (!candidate) {
                // 2) Première leçon non terminée dans l'ordre
                candidate = allLessonIds.find(lid => !progById.get(lid)?.completed) || null
              }
              if (!candidate) {
                // 3) Tout est terminé: reprendre à la dernière leçon
                candidate = allLessonIds[allLessonIds.length - 1] || null
              }
              setResumeLessonId(candidate)
            } else {
              setResumeLessonId(null)
            }
          } catch {
            setResumeLessonId(null)
          }
        }
      } catch (e: any) {
        toast({ title: 'Erreur', description: e.message ?? 'Impossible de charger le cours', variant: 'destructive' })
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id, profile?.id, toast])

  // Suppression de la redirection automatique: on reste sur la page détail

  // Calculer la progression du cours pour l'utilisateur
  useEffect(() => {
    const computeProgressAndUnlocks = async () => {
      try {
        if (!profile?.id || !course) return
        const lessonIds = course.modules.flatMap(m => m.lessons.map(l => l.id))
        if (lessonIds.length === 0) {
          setCourseProgress(0)
          setModuleUnlocked([])
          return
        }
        const { data: prog } = await supabase
          .from('lesson_progress')
          .select('lesson_id, completed')
          .eq('student_id', profile.id)
          .in('lesson_id', lessonIds)
        const completedSet = new Set((prog || []).filter((p: any) => p.completed).map((p: any) => p.lesson_id as string))
        const total = lessonIds.length
        const done = lessonIds.reduce((acc, lid) => acc + (completedSet.has(lid) ? 1 : 0), 0)
        const pct = total > 0 ? Math.round((done / total) * 100) : 0
        setCourseProgress(pct)

        // Déterminer quels modules sont complétés
        const moduleCompleted = course.modules.map(m => m.lessons.every(l => completedSet.has(l.id)))
        // Règle de déverrouillage séquentiel: module 0 toujours déverrouillé,
        // module i déverrouillé si module i-1 complété.
        const unlocked: boolean[] = course.modules.map((_, i) => i === 0 ? true : !!moduleCompleted[i - 1])
        setModuleUnlocked(unlocked)
      } catch {
        setCourseProgress(0)
        setModuleUnlocked(course ? course.modules.map((_, i) => i === 0) : [])
      }
    }
    computeProgressAndUnlocks()
  }, [course, profile?.id, isEnrolled])

  // Charger les avis pour la liste paginée
  useEffect(() => {
    const loadReviews = async () => {
      try {
        if (!id) return
        const from = (reviewsPage - 1) * pageSize
        const to = from + pageSize - 1
        const { data } = await (supabase as any)
          .from('course_reviews')
          .select('id, rating, comment, created_at, profiles:profile_id(first_name,last_name)')
          .eq('course_id', id)
          .order('created_at', { ascending: false })
          .range(from, to)
        setReviews(data || [])
      } catch {
        setReviews([])
      }
    }
    loadReviews()
  }, [id, reviewsPage])

  // Charger l’avis de l’utilisateur connecté pour préremplir/éditer
  useEffect(() => {
    const loadMyReview = async () => {
      try {
        if (!profile?.id || !id) { setMyReview(null); return }
        const { data } = await (supabase as any)
          .from('course_reviews')
          .select('rating, comment')
          .eq('course_id', id)
          .eq('profile_id', profile.id)
          .maybeSingle()
        if (data) {
          setMyReview({ rating: data.rating || 0, comment: data.comment || '' })
          setRatingInput(data.rating || 0)
          setCommentInput(data.comment || '')
        } else {
          setMyReview(null)
          setRatingInput(0)
          setCommentInput('')
        }
      } catch {
        setMyReview(null)
      }
    }
    loadMyReview()
  }, [id, profile?.id])

  const submitReview = async () => {
    try {
      if (!user) { navigate('/auth'); return }
      if (!profile?.id || !id) return
      if (!ratingInput) { toast({ title: 'Note requise', description: 'Veuillez sélectionner une note.' }); return }
      setSubmittingReview(true)
      const { error } = await (supabase as any)
        .from('course_reviews')
        .upsert({ course_id: id, profile_id: profile.id, rating: ratingInput, comment: commentInput }, { onConflict: 'course_id,profile_id' })
      if (error) throw error
      toast({ title: 'Avis enregistré', description: 'Merci pour votre retour !' })
      // Recharger agrégats et liste
      setReviewsPage(1)
      // recharge agrégats
      try {
        const [{ count: rCount }, { data: ratings } ] = await Promise.all([
          (supabase as any).from('course_reviews').select('id', { count: 'exact', head: true }).eq('course_id', id),
          (supabase as any).from('course_reviews').select('rating').eq('course_id', id).limit(1000),
        ])
        setReviewsCount(typeof rCount === 'number' ? rCount : 0)
        if (ratings && ratings.length > 0) {
          const avg = ratings.reduce((acc: number, r: any) => acc + (r.rating || 0), 0) / ratings.length
          setRatingAvg(Number.isFinite(avg) ? Math.round(avg * 10) / 10 : null)
        } else {
          setRatingAvg(null)
        }
      } catch {}
      // recharger mon avis
      setMyReview({ rating: ratingInput, comment: commentInput })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e?.message || 'Impossible d\'enregistrer l\'avis', variant: 'destructive' })
    } finally {
      setSubmittingReview(false)
    }
  }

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
        user_id: profile.id,
        course_id: course.id,
      })
      if (error) throw error
      setIsEnrolled(true)
      toast({ title: 'Inscription réussie', description: 'Vous êtes inscrit à ce cours.' })
      // Rester sur la page de détail du cours; recalculer les déverrouillages
      setResumeLessonId(null)
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message ?? 'Inscription impossible', variant: 'destructive' })
    } finally {
      setEnrolling(false)
    }
  }

  if (loading) return (
    <Layout>
      <div className="p-8 max-w-6xl mx-auto">Chargement...</div>
    </Layout>
  )

  if (!course) return (
    <Layout>
      <div className="p-8 max-w-5xl mx-auto">Cours introuvable.</div>
    </Layout>
  )

  const fmtDuration = (mins: number) => {
    const h = Math.floor(mins / 60)
    const m = mins % 60
    if (h > 0 && m > 0) return `${h}h ${m}min`
    if (h > 0) return `${h}h`
    return `${m}min`
  }

  const isPremium = typeof course.price === 'number' && course.price > 0
  const priceFmt = (v?: number | null) => (typeof v === 'number' ? `${v.toLocaleString('fr-FR')} CFA` : 'Gratuit')
  const fmtDate = (d?: string | null) => d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : ''

  return (
    <Layout>
      <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-6">
        {/* Lien retour catalogue */}
        <div>
          <Link to="/courses" className="text-sm text-primary hover:underline">← Retour au catalogue</Link>
        </div>

        {/* En-tête cours */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {course.level && <Badge variant="secondary">{course.level}</Badge>}
            {course.category?.name && <Badge variant="outline">{course.category.name}</Badge>}
            {isPremium && !isEnrolled && <Badge>Premium</Badge>}
          </div>
          <h1 className="text-3xl md:text-4xl font-bold">{course.title}</h1>
          {course.description && (
            <p className="text-muted-foreground max-w-3xl">{course.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <span>{fmtDuration(totalDurationMinutes)}</span>
            <span>{studentsCount.toLocaleString('fr-FR')} étudiants</span>
            {ratingAvg !== null && (
              <span>{ratingAvg.toFixed(1)} ({reviewsCount.toLocaleString('fr-FR')} avis)</span>
            )}
          </div>
        </div>

        {/* Illustration */}
        {course.thumbnail_url && (
          <img src={course.thumbnail_url} alt={course.title} className="w-full max-h-[420px] object-cover rounded border" />
        )}

        {/* Contenu du cours + Panneau prix */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <main className="md:col-span-8 space-y-4">
            <h2 className="text-xl font-semibold">Contenu du cours</h2>
            {course.modules.length === 0 ? (
              <Card>
                <CardContent className="p-4 text-sm text-muted-foreground">Aucun module pour le moment.</CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {course.modules.map((m, mi) => (
                  <Card key={m.id}>
                    <CardHeader>
                      <CardTitle className="text-base">Module {mi+1} — {m.title}</CardTitle>
                      {(m.start_date || m.end_date) && (
                        <div className="text-xs text-muted-foreground mt-1">
                          {fmtDate(m.start_date)}{m.end_date ? ` - ${fmtDate(m.end_date)}` : ''}
                        </div>
                      )}
                    </CardHeader>
                    <CardContent className="p-0">
                      <ul className="divide-y">
                        {m.lessons.map((l, li) => (
                          <li key={l.id} className="px-4 py-3 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span className="text-muted-foreground text-sm w-5 text-right">{li+1}</span>
                              {isEnrolled && moduleUnlocked[mi] ? (
                                <Link className="hover:underline" to={`/lessons/${l.id}`}>{l.title}</Link>
                              ) : (
                                <span className="text-foreground/80 flex items-center gap-2"><Lock className="h-4 w-4" />{l.title}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="text-sm text-muted-foreground">
                                {l.duration_minutes ? fmtDuration(l.duration_minutes) : '—'}
                              </div>
                              {isStaff && (
                                <Button asChild size="sm" variant="outline">
                                  <Link to={`/lessons/${l.id}/quiz`}>Gérer le quiz</Link>
                                </Button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </main>

          <aside className="md:col-span-4 space-y-4">
            {/* Bloc prix et inscription */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{isEnrolled ? 'Vous êtes inscrit' : (isPremium ? 'Prix fixe' : 'Gratuit')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {!isEnrolled && (
                  <div className="text-2xl font-bold">{priceFmt(course.price)}</div>
                )}
                {!isEnrolled ? (
                  <Button className="w-full" onClick={handleEnroll} disabled={enrolling}>
                    {enrolling ? 'Inscription...' : isPremium ? `Payer ${priceFmt(course.price)} et s'inscrire` : "S'inscrire"}
                  </Button>
                ) : (
                  <>
                    {resumeLessonId ? (
                      <Button className="w-full" asChild>
                        <Link to={`/lessons/${resumeLessonId}`}>Continuer</Link>
                      </Button>
                    ) : (
                      <Button className="w-full" asChild>
                        <Link to={`/me/courses`}>Voir mes cours</Link>
                      </Button>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            {/* Ce cours inclut */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Ce cours inclut :</CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-2 text-foreground/90">
                <div>{fmtDuration(totalDurationMinutes)} de contenu vidéo</div>
                <div>{totalLessons} leçon(s)</div>
                <div>Accès à vie</div>
                <div>Communauté d'apprenants</div>
              </CardContent>
            </Card>

            {/* Actions propriétaire/admin */}
            {isOwnerOrAdmin && (
              <Button variant="outline" className="w-full" onClick={() => navigate(`/courses/${id}/manage`)}>Gérer le cours</Button>
            )}
          </aside>
        </div>

        {/* Avis des étudiants */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-8 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Avis des étudiants</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-sm text-muted-foreground">
                  {ratingAvg !== null ? (
                    <span>Note moyenne: <span className="font-medium">{ratingAvg.toFixed(1)}</span> ({reviewsCount.toLocaleString('fr-FR')} avis)</span>
                  ) : (
                    <span>Aucun avis pour le moment.</span>
                  )}
                </div>

                {reviews.map((r) => (
                  <div key={r.id} className="border rounded p-3">
                    <div className="flex items-center justify-between text-sm">
                      <div className="font-medium">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <span key={i} className={i < (r.rating || 0) ? 'text-yellow-500' : 'text-muted-foreground'}>★</span>
                        ))}
                      </div>
                      <div className="text-muted-foreground">
                        {r.profiles ? `${r.profiles.first_name ?? ''} ${r.profiles.last_name ?? ''}`.trim() : ''}
                        <span className="ml-2">{new Date(r.created_at).toLocaleDateString('fr-FR')}</span>
                      </div>
                    </div>
                    {r.comment && <div className="mt-2 text-sm">{r.comment}</div>}
                  </div>
                ))}

                {reviewsCount > pageSize && (
                  <div className="flex items-center justify-between text-sm">
                    <Button variant="outline" size="sm" disabled={reviewsPage === 1} onClick={() => setReviewsPage((p) => Math.max(1, p - 1))}>Précédent</Button>
                    <div>Page {reviewsPage}</div>
                    <Button variant="outline" size="sm" disabled={reviewsPage * pageSize >= reviewsCount} onClick={() => setReviewsPage((p) => p + 1)}>Suivant</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="md:col-span-4 space-y-4">
            {isEnrolled && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Donner votre avis</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        className={`text-2xl mr-1 ${i < ratingInput ? 'text-yellow-500' : 'text-muted-foreground'}`}
                        onClick={() => setRatingInput(i + 1)}
                        aria-label={`Note ${i + 1}`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <div>
                    <textarea
                      className="w-full min-h-[100px] border rounded p-2 text-sm"
                      placeholder="Partagez votre expérience (facultatif)"
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                    />
                  </div>
                  <div>
                    <Button className="w-full" disabled={submittingReview} onClick={submitReview}>
                      {submittingReview ? 'Envoi...' : (myReview ? 'Mettre à jour mon avis' : 'Publier mon avis')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </Layout>
  )

}
