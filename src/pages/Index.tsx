import { Navigate, Link, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { BookOpen, Users, Award, ArrowRight, Play, Star, Clock } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'

interface HomeCourseItem {
  id: string
  title: string
  thumbnail_url: string | null
  level: string | null
  price: number | null
}

const Index = () => {
  const { user, loading } = useAuth()
  const [homeCourses, setHomeCourses] = useState<HomeCourseItem[]>([])
  const [loadingCourses, setLoadingCourses] = useState<boolean>(true)
  const navigate = useNavigate()

  const handleViewAll = () => {
    if (user) {
      navigate('/courses')
    } else {
      navigate('/auth', { state: { from: '/courses' }, replace: true })
    }
  }

  const handleViewCourse = (id: string) => {
    if (user) {
      navigate(`/courses/${id}`)
    } else {
      navigate('/auth', { state: { from: `/courses/${id}` }, replace: true })
    }
  }

  useEffect(() => {
    const load = async () => {
      try {
        setLoadingCourses(true)
        const { data } = await supabase
          .from('courses')
          .select('id, title, thumbnail_url, level, price, is_published')
          .eq('is_published', true)
          .order('created_at', { ascending: false })
          .limit(6)
        setHomeCourses((data || []).map((c: any) => ({
          id: c.id,
          title: c.title,
          thumbnail_url: c.thumbnail_url ?? null,
          level: c.level ?? null,
          price: c.price ?? null,
        })))
      } finally {
        setLoadingCourses(false)
      }
    }
    load()
  }, [])

  // Redirect authenticated users to dashboard
  if (user && !loading) {
    return <Navigate to="/dashboard" replace />
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 to-primary/10">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <span className="logo-badge--brand">
              <img src="/logo.jpg" alt="IAI - Learning" className="brand-logo brand-logo--invert" />
            </span>
            <div>
              <h1 className="text-xl font-bold">IAI - Learning</h1>
              <p className="text-xs text-muted-foreground">Plateforme e-learning</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <Button variant="outline" asChild>
              <a href="/auth">Connexion</a>
            </Button>
            <Button className="bg-brand-gradient text-white soft-transition hover:opacity-90" asChild>
              <a href="/auth">Commencer</a>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center max-w-4xl mx-auto">
          <h1 className="text-5xl md:text-6xl font-bold mb-6 text-brand-gradient">
            Développez vos compétences avec IAI
          </h1>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Accédez à des cours de qualité, apprenez à votre rythme et obtenez des certifications reconnues dans votre domaine
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" className="text-lg px-8 bg-brand-gradient text-white soft-transition hover:opacity-90" asChild>
              <a href="/auth">
                Commencer gratuitement
                <ArrowRight className="ml-2 h-5 w-5" />
              </a>
            </Button>
            <Button variant="outline" size="lg" className="text-lg px-8">
              <Play className="mr-2 h-5 w-5" />
              Voir la démo
            </Button>
          </div>
        </div>
      </section>

      {/* Courses Section */}
      <section className="container mx-auto px-4 py-16">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-3xl font-bold">Cours populaires</h2>
            <p className="text-muted-foreground">Découvrez nos derniers cours publiés</p>
          </div>
          <Button variant="outline" onClick={handleViewAll}>Voir tout</Button>
        </div>

        {loadingCourses ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="w-full h-40 bg-muted rounded" />
                <div className="h-4 bg-muted rounded mt-3 w-2/3" />
                <div className="h-3 bg-muted rounded mt-2 w-1/3" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {homeCourses.map(c => (
              <Card key={c.id} className="overflow-hidden hover:shadow-md transition-shadow">
                {c.thumbnail_url ? (
                  <img src={c.thumbnail_url} alt={c.title} className="w-full h-40 object-cover" />
                ) : (
                  <div className="w-full h-40 bg-muted" />
                )}
                <CardHeader className="pb-2">
                  <CardTitle className="line-clamp-2 text-base">{c.title}</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-between text-sm">
                  <div className="text-muted-foreground">
                    {c.level ?? '—'}
                  </div>
                  <div className="font-medium">
                    {typeof c.price === 'number' ? `${c.price.toLocaleString('fr-FR')} CFA` : 'Gratuit'}
                  </div>
                </CardContent>
                <CardContent className="pt-0">
                  <Button className="w-full" onClick={() => handleViewCourse(c.id)}>
                    Voir le cours
                  </Button>
                </CardContent>
              </Card>
            ))}
            {homeCourses.length === 0 && (
              <div className="text-muted-foreground">Aucun cours publié pour le moment.</div>
            )}
          </div>
        )}
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-4">Pourquoi choisir IAI Compétences ?</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Une plateforme complète pour votre développement professionnel
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <Card className="text-center">
            <CardHeader>
              <div className="mx-auto bg-primary/10 rounded-full p-3 w-16 h-16 flex items-center justify-center mb-4">
                <BookOpen className="h-8 w-8 text-primary" />
              </div>
              <CardTitle>Cours Interactifs</CardTitle>
              <CardDescription>
                Des contenus riches avec vidéos, quiz et exercices pratiques
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="text-center">
            <CardHeader>
              <div className="mx-auto bg-primary/10 rounded-full p-3 w-16 h-16 flex items-center justify-center mb-4">
                <Users className="h-8 w-8 text-primary" />
              </div>
              <CardTitle>Communauté Active</CardTitle>
              <CardDescription>
                Échangez avec d'autres apprenants et des experts du domaine
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="text-center">
            <CardHeader>
              <div className="mx-auto bg-primary/10 rounded-full p-3 w-16 h-16 flex items-center justify-center mb-4">
                <Award className="h-8 w-8 text-primary" />
              </div>
              <CardTitle>Certifications</CardTitle>
              <CardDescription>
                Obtenez des certificats reconnus pour valoriser vos compétences
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* Stats Section */}
      <section className="bg-background/50 backdrop-blur">
        <div className="container mx-auto px-4 py-16">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="text-3xl font-bold text-primary mb-2">500+</div>
              <p className="text-muted-foreground">Cours disponibles</p>
            </div>
            <div>
              <div className="text-3xl font-bold text-primary mb-2">10K+</div>
              <p className="text-muted-foreground">Étudiants actifs</p>
            </div>
            <div>
              <div className="text-3xl font-bold text-primary mb-2">95%</div>
              <p className="text-muted-foreground">Taux de satisfaction</p>
            </div>
            <div>
              <div className="text-3xl font-bold text-primary mb-2">24/7</div>
              <p className="text-muted-foreground">Support disponible</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-20">
        <Card className="max-w-4xl mx-auto text-center">
          <CardHeader className="pb-8">
            <CardTitle className="text-3xl mb-4">Prêt à commencer votre parcours ?</CardTitle>
            <CardDescription className="text-lg">
              Rejoignez des milliers d'apprenants qui développent leurs compétences avec IAI Compétences
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" className="text-lg px-8" asChild>
                <a href="/auth">
                  Créer mon compte gratuit
                  <ArrowRight className="ml-2 h-5 w-5" />
                </a>
              </Button>
              <Button variant="outline" size="lg" className="text-lg px-8" asChild>
                <a href="/auth">
                  Se connecter
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Footer */}
      <footer className="border-t bg-background/95 backdrop-blur">
        <div className="container mx-auto px-4 py-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="flex items-center space-x-3 mb-4 md:mb-0">
              <span className="logo-badge--brand">
                <img src="/logo.jpg" alt="IAI - Learning" className="brand-logo brand-logo--invert" />
              </span>
              <span className="font-semibold">IAI - Learning</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2024 IAI - Learning. Tous droits réservés.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
