import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/hooks/useAuth'
import Layout from '@/components/Layout'
import { BookOpen, Play, Award, Clock, Search, Star } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useTranslation } from 'react-i18next'

interface StudentStats {
  enrolledCourses: number
  completedCourses: number
  totalWatchTime: number
  certificates: number
  averageProgress: number
}

interface Course {
  id: string
  title: string
  description: string
  thumbnail_url: string
  progress: number
  instructor_name: string
  category_name: string
  duration_hours: number
  level: string
}

export default function StudentDashboard() {
  const { profile } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [stats, setStats] = useState<StudentStats>({
    enrolledCourses: 0,
    completedCourses: 0,
    totalWatchTime: 0,
    certificates: 0,
    averageProgress: 0
  })
  const [enrolledCourses, setEnrolledCourses] = useState<Course[]>([])
  const [recommendedCourses, setRecommendedCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [enrollingId, setEnrollingId] = useState<string | null>(null)
  const [lastVisitedByCourse, setLastVisitedByCourse] = useState<Record<string, string>>({})

  useEffect(() => {
    if (profile?.id) {
      fetchStudentData()
    }
  }, [profile])

  const fetchStudentData = async () => {
    try {
      if (!profile?.id) return

      // Fetch enrollments with course details
      const { data: enrollments } = await supabase
        .from('enrollments')
        .select(`
          *,
          courses!inner(
            id,
            title,
            description,
            thumbnail_url,
            duration_hours,
            level,
            profiles!instructor_id(first_name, last_name),
            categories(name)
          )
        `)
        .eq('user_id', profile.id)

      // Format enrolled courses
      const formattedEnrolled = enrollments?.map(enrollment => ({
        id: enrollment.courses.id,
        title: enrollment.courses.title,
        description: enrollment.courses.description,
        thumbnail_url: enrollment.courses.thumbnail_url,
        progress: enrollment.progress || 0,
        instructor_name: `${enrollment.courses.profiles?.first_name || ''} ${enrollment.courses.profiles?.last_name || ''}`.trim(),
        category_name: enrollment.courses.categories?.name || '',
        duration_hours: enrollment.courses.duration_hours,
        level: enrollment.courses.level
      })) || []

      setEnrolledCourses(formattedEnrolled)

      // Fetch last visited lesson per enrolled course (if any)
      if (formattedEnrolled.length > 0 && profile?.id) {
        try {
          const { data: lp } = await supabase
            .from('lesson_progress')
            .select('lesson_id, last_visited_at, lessons:lesson_id(id, module_id, modules:module_id(course_id))')
            .eq('student_id', profile.id)
            .not('last_visited_at', 'is', null)
            .order('last_visited_at', { ascending: false })

          const map: Record<string, string> = {}
          ;(lp || []).forEach((row: any) => {
            const cid = row?.lessons?.modules?.course_id
            const lid = row?.lesson_id
            if (cid && lid && !(cid in map)) {
              map[cid] = lid
            }
          })
          setLastVisitedByCourse(map)
        } catch (e) {
          setLastVisitedByCourse({})
        }
      } else {
        setLastVisitedByCourse({})
      }

      // Fetch recommended courses (published courses not enrolled in)
      const enrolledCourseIds = formattedEnrolled.map(c => c.id)
      let recommendedQuery = supabase
        .from('courses')
        .select(`
          id,
          title,
          description,
          thumbnail_url,
          duration_hours,
          level,
          profiles!instructor_id(first_name, last_name),
          categories(name)
        `)
        .eq('is_published', true)

      if (enrolledCourseIds.length > 0) {
        const quoted = enrolledCourseIds.map(id => `"${id}"`).join(',')
        recommendedQuery = recommendedQuery.not('id', 'in', `(${quoted})`)
      }

      const { data: recommended } = await recommendedQuery.limit(6)

      const formattedRecommended = recommended?.map(course => ({
        id: course.id,
        title: course.title,
        description: course.description,
        thumbnail_url: course.thumbnail_url,
        progress: 0,
        instructor_name: `${course.profiles?.first_name || ''} ${course.profiles?.last_name || ''}`.trim(),
        category_name: course.categories?.name || '',
        duration_hours: course.duration_hours,
        level: course.level
      })) || []

      setRecommendedCourses(formattedRecommended)

      // Calculate stats
      const completedCount = formattedEnrolled.filter(c => c.progress >= 100).length
      const sumProgress = formattedEnrolled.reduce((acc, c) => acc + (c.progress || 0), 0)
      const averageProgress = formattedEnrolled.length > 0 ? Math.round(sumProgress / formattedEnrolled.length) : 0

      // Calcul du temps d'étude pour le mois courant
      const startOfMonth = new Date()
      startOfMonth.setDate(1)
      startOfMonth.setHours(0, 0, 0, 0)
      const startIso = startOfMonth.toISOString()
      const startNext = new Date(startOfMonth)
      startNext.setMonth(startNext.getMonth() + 1)
      const nextIso = startNext.toISOString()

      // 1) Essayer via la vue agrégée monthly_study_time (si migration appliquée)
      let monthlySeconds = 0
      try {
        const { data: agg, error: aggErr } = await (supabase as any)
          .from('monthly_study_time')
          .select('total_seconds')
          .eq('student_id', profile.id)
          .gte('month', startIso)
          .lt('month', nextIso)
          .maybeSingle()
        if (!aggErr && agg?.total_seconds != null) {
          monthlySeconds = Number(agg.total_seconds) || 0
        } else {
          throw aggErr || new Error('no_agg')
        }
      } catch {
        // 2) Fallback: calcul côté client sur lesson_progress
        const { data: lpForMonth } = await supabase
          .from('lesson_progress')
          .select('watch_time_seconds, last_visited_at, completed_at')
          .eq('student_id', profile.id)
        monthlySeconds = (lpForMonth || []).reduce((acc: number, row: any) => {
          const lastVisited = row.last_visited_at ? new Date(row.last_visited_at) : null
          const completedAt = row.completed_at ? new Date(row.completed_at) : null
          const inMonth = (lastVisited && lastVisited >= startOfMonth) || (completedAt && completedAt >= startOfMonth)
          return inMonth ? acc + (Number(row.watch_time_seconds) || 0) : acc
        }, 0)
      }

      const monthlyHours = Math.floor(monthlySeconds / 3600)
      
      setStats({
        enrolledCourses: formattedEnrolled.length,
        completedCourses: completedCount,
        totalWatchTime: monthlyHours,
        certificates: completedCount,
        averageProgress
      })

    } catch (error) {
      console.error('Error fetching student data:', error)
    } finally {
      setLoading(false)
    }
  }

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'beginner': return 'bg-green-500'
      case 'intermediate': return 'bg-yellow-500'
      case 'advanced': return 'bg-red-500'
      default: return 'bg-gray-500'
    }
  }

  const getLevelText = (level: string) => {
    switch (level) {
      case 'beginner': return t('levels.beginner')
      case 'intermediate': return t('levels.intermediate')
      case 'advanced': return t('levels.advanced')
      default: return t('levels.undefined')
    }
  }

  return (
    <Layout>
      <div className="p-8 space-y-8">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">{t('student.header.title')}</h1>
            <p className="text-muted-foreground mt-1">
              {t('student.header.subtitle')}
            </p>
          </div>
          <Button asChild>
            <Link to="/courses">
              <Search className="h-4 w-4 mr-2" />
              {t('student.header.exploreButton')}
            </Link>
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('student.stats.enrolled.title')}</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? '...' : stats.enrolledCourses}</div>
              <p className="text-xs text-muted-foreground">
                {t('student.stats.enrolled.subtitle')}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('student.stats.completed.title')}</CardTitle>
              <Award className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? '...' : stats.completedCourses}</div>
              <p className="text-xs text-muted-foreground">
                {t('student.stats.completed.subtitle')}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('student.stats.studyTime.title')}</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? '...' : stats.totalWatchTime}h</div>
              <p className="text-xs text-muted-foreground">
                {t('student.stats.studyTime.subtitle')}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('student.stats.progress.title')}</CardTitle>
              <Star className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {loading ? '...' : stats.averageProgress}%
              </div>
              <p className="text-xs text-muted-foreground">
                {t('student.stats.progress.subtitle')}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="courses" className="space-y-4">
          <TabsList>
            <TabsTrigger value="courses">{t('student.tabs.courses')}</TabsTrigger>
            <TabsTrigger value="discover">{t('student.tabs.discover')}</TabsTrigger>
            <TabsTrigger value="achievements">{t('student.tabs.achievements')}</TabsTrigger>
          </TabsList>

          <TabsContent value="courses" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t('student.courses.continue.title')}</CardTitle>
                <CardDescription>
                  {t('student.courses.continue.description')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="animate-pulse">
                        <div className="bg-muted rounded-lg h-48"></div>
                      </div>
                    ))}
                  </div>
                ) : enrolledCourses.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {enrolledCourses.map(course => (
                      <Card key={course.id} className="cursor-pointer hover:shadow-md transition-shadow">
                        <CardContent className="p-4">
                          <div className="aspect-video bg-muted rounded-md mb-3 flex items-center justify-center">
                            <Play className="h-8 w-8 text-muted-foreground" />
                          </div>
                          <h3 className="font-semibold mb-2 line-clamp-2">{course.title}</h3>
                          <p className="text-sm text-muted-foreground mb-2">
                            {t('student.courses.by', { name: course.instructor_name })}
                          </p>
                          <div className="flex items-center gap-2 mb-3">
                            <Badge variant="secondary" className="text-xs">
                              {course.category_name}
                            </Badge>
                            <Badge variant="outline" className={`text-xs ${getLevelColor(course.level)}` }>
                              {getLevelText(course.level)}
                            </Badge>
                          </div>
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span>{t('student.courses.progress')}</span>
                              <span>{Math.round(course.progress)}%</span>
                            </div>
                            <Progress value={course.progress} className="h-2" />
                          </div>
                          <Button asChild className="w-full mt-3" size="sm">
                            <Link to={lastVisitedByCourse[course.id] ? `/lessons/${lastVisitedByCourse[course.id]}` : `/courses/${course.id}`}>
                              <Play className="h-4 w-4 mr-2" />
                              {t('student.courses.continue.button')}
                            </Link>
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-medium mb-2">{t('student.courses.none.title')}</h3>
                    <p className="text-muted-foreground mb-4">
                      {t('student.courses.none.description')}
                    </p>
                    <Button asChild>
                      <Link to="/courses">{t('student.courses.none.discoverButton')}</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="discover" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t('student.discover.title')}</CardTitle>
                <CardDescription>
                  {t('student.discover.description')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {recommendedCourses.map(course => (
                    <Card key={course.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        {course.thumbnail_url ? (
                          <img
                            src={course.thumbnail_url}
                            alt={course.title}
                            className="aspect-video w-full object-cover rounded-md mb-3 cursor-pointer"
                            onClick={() => navigate(`/courses/${course.id}`)}
                          />
                        ) : (
                          <div
                            className="aspect-video bg-muted rounded-md mb-3 flex items-center justify-center cursor-pointer"
                            onClick={() => navigate(`/courses/${course.id}`)}
                            role="button"
                            aria-label={t('student.discover.ariaOpenCourse', { title: course.title })}
                          >
                            <Play className="h-8 w-8 text-muted-foreground" />
                          </div>
                        )}
                        <h3
                          className="font-semibold mb-2 line-clamp-2 cursor-pointer hover:underline"
                          onClick={() => navigate(`/courses/${course.id}`)}
                        >
                          {course.title}
                        </h3>
                        <p className="text-sm text-muted-foreground mb-2">
                          {t('student.courses.by', { name: course.instructor_name })}
                        </p>
                        <div className="flex items-center gap-2 mb-3">
                          <Badge variant="secondary" className="text-xs">
                            {course.category_name}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            {course.duration_hours}h
                          </Badge>
                        </div>
                        <Button
                          className="w-full"
                          size="sm"
                          disabled={enrollingId === course.id}
                          onClick={async () => {
                            if (!profile?.id) {
                              toast({ title: t('student.discover.enroll.loginRequiredTitle'), description: t('student.discover.enroll.loginRequiredDesc') })
                              navigate('/auth')
                              return
                            }
                            try {
                              setEnrollingId(course.id)
                              const { error } = await supabase.from('enrollments').insert({
                                user_id: profile.id,
                                course_id: course.id,
                              })
                              if (error) {
                                toast({ title: t('student.discover.enroll.cannotTitle'), description: error.message })
                                return
                              }
                              toast({ title: t('student.discover.enroll.successTitle'), description: t('student.discover.enroll.successDesc') })
                              navigate(`/courses/${course.id}`)
                            } catch (e: any) {
                              toast({ title: t('common.error'), description: e?.message || t('common.unknownError') })
                            } finally {
                              setEnrollingId(null)
                            }
                          }}
                        >
                          {enrollingId === course.id ? t('student.discover.enroll.buttonLoading') : t('student.discover.enroll.button')}
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="achievements">
            <Card>
              <CardHeader>
                <CardTitle>{t('student.achievements.title')}</CardTitle>
                <CardDescription>
                  {t('student.achievements.description')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <Award className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium mb-2">{t('student.achievements.noneTitle')}</h3>
                  <p className="text-muted-foreground">
                    {t('student.achievements.noneDesc')}
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  )
}