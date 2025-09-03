import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/hooks/useAuth'
import Layout from '@/components/Layout'
import { BookOpen, Users, Play, Plus, Edit, BarChart3 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

interface InstructorStats {
  myCourses: number
  totalStudents: number
  publishedCourses: number
  draftCourses: number
}

export default function InstructorDashboard() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [stats, setStats] = useState<InstructorStats>({
    myCourses: 0,
    totalStudents: 0,
    publishedCourses: 0,
    draftCourses: 0
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (profile?.id) {
      fetchStats()
    }
  }, [profile])

  const fetchStats = async () => {
    try {
      if (!profile?.id) return

      // Fetch instructor's courses
      const { data: courses, count: coursesCount } = await supabase
        .from('courses')
        .select('*', { count: 'exact' })
        .eq('instructor_id', profile.id)

      // Count published vs draft
      const publishedCount = courses?.filter(c => c.is_published).length || 0
      const draftCount = courses?.filter(c => !c.is_published).length || 0

      // Fetch total enrollments for instructor's courses
      const courseIds = courses?.map(c => c.id) || []
      let totalStudents = 0
      
      if (courseIds.length > 0) {
        const { count: studentsCount } = await supabase
          .from('enrollments')
          .select('*', { count: 'exact', head: true })
          .in('course_id', courseIds)
        
        totalStudents = studentsCount || 0
      }

      setStats({
        myCourses: coursesCount || 0,
        totalStudents,
        publishedCourses: publishedCount,
        draftCourses: draftCount
      })
    } catch (error) {
      console.error('Error fetching instructor stats:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout>
      <div className="p-8 space-y-8">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">{t('instructor.header.title')}</h1>
            <p className="text-muted-foreground mt-1">
              {t('instructor.header.subtitle')}
            </p>
          </div>
          <Button onClick={() => navigate('/courses/new')}>
            <Plus className="h-4 w-4 mr-2" />
            {t('instructor.header.createCourse')}
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('instructor.stats.myCourses.title')}</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? '...' : stats.myCourses}</div>
              <p className="text-xs text-muted-foreground">
                {t('instructor.stats.myCourses.subtitle', { published: stats.publishedCourses, drafts: stats.draftCourses })}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('instructor.stats.totalStudents.title')}</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? '...' : stats.totalStudents}</div>
              <p className="text-xs text-muted-foreground">
                {t('instructor.stats.totalStudents.subtitle')}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('instructor.stats.published.title')}</CardTitle>
              <Play className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? '...' : stats.publishedCourses}</div>
              <p className="text-xs text-muted-foreground">
                {t('instructor.stats.published.subtitle')}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('instructor.stats.publishRate.title')}</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {loading ? '...' : stats.myCourses > 0 ? Math.round((stats.publishedCourses / stats.myCourses) * 100) : 0}%
              </div>
              <p className="text-xs text-muted-foreground">
                {t('instructor.stats.publishRate.subtitle')}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="courses" className="space-y-4">
          <TabsList>
            <TabsTrigger value="courses">{t('instructor.tabs.courses')}</TabsTrigger>
            <TabsTrigger value="students">{t('instructor.tabs.students')}</TabsTrigger>
            <TabsTrigger value="analytics">{t('instructor.tabs.analytics')}</TabsTrigger>
          </TabsList>

          <TabsContent value="courses" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>{t('instructor.courses.recent.title')}</CardTitle>
                  <CardDescription>
                    {t('instructor.courses.recent.description')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <h4 className="font-medium">{t('instructor.courses.recent.sample1.title')}</h4>
                        <p className="text-sm text-muted-foreground">{t('instructor.courses.recent.sample1.subtitle')}</p>
                      </div>
                      <Button variant="outline" size="sm">
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <h4 className="font-medium">{t('instructor.courses.recent.sample2.title')}</h4>
                        <p className="text-sm text-muted-foreground">{t('instructor.courses.recent.sample2.subtitle')}</p>
                      </div>
                      <Button variant="outline" size="sm">
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t('instructor.quickActions.title')}</CardTitle>
                  <CardDescription>
                    {t('instructor.quickActions.description')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button className="w-full justify-start" onClick={() => navigate('/courses/new')}>
                    <Plus className="h-4 w-4 mr-2" />
                    {t('instructor.quickActions.createCourse')}
                  </Button>
                  <Button variant="outline" className="w-full justify-start">
                    <BookOpen className="h-4 w-4 mr-2" />
                    {t('instructor.quickActions.importContent')}
                  </Button>
                  <Button variant="outline" className="w-full justify-start">
                    <BarChart3 className="h-4 w-4 mr-2" />
                    {t('instructor.quickActions.viewStats')}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="students">
            <Card>
              <CardHeader>
                <CardTitle>{t('instructor.students.title')}</CardTitle>
                <CardDescription>
                  {t('instructor.students.description')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  {t('instructor.students.todo')}
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics">
            <Card>
              <CardHeader>
                <CardTitle>{t('instructor.analytics.title')}</CardTitle>
                <CardDescription>
                  {t('instructor.analytics.description')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  {t('instructor.analytics.todo')}
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  )
}