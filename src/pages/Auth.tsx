import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/use-toast'
import { BookOpen, Users, GraduationCap } from 'lucide-react'

export default function Auth() {
  const { user, signIn, signUp, loading, resetPassword } = useAuth()
  const [isLoading, setIsLoading] = useState(false)
  const [showResetPassword, setShowResetPassword] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetSent, setResetSent] = useState(false)
  const location = useLocation()
  const rawFrom = (location.state as any)?.from
  const from = typeof rawFrom === 'string' ? rawFrom : (rawFrom?.pathname ?? '/dashboard')
  const { toast } = useToast()

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetEmail) {
      toast({
        title: 'Erreur',
        description: 'Veuillez entrer votre adresse email',
        variant: 'destructive'
      })
      return
    }

    setIsLoading(true)
    const { error } = await resetPassword(resetEmail)
    setIsLoading(false)

    if (error) {
      toast({
        title: 'Erreur',
        description: error.message || 'Une erreur est survenue lors de l\'envoi de l\'email de réinitialisation',
        variant: 'destructive'
      })
    } else {
      setResetSent(true)
      toast({
        title: 'Email envoyé',
        description: 'Un lien de réinitialisation a été envoyé à votre adresse email.'
      })
    }
  }

  // Redirect if already authenticated (back to the original route if any)
  if (user && !loading) {
    return <Navigate to={from} replace />
  }

  const handleSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsLoading(true)
    
    const formData = new FormData(e.currentTarget)
    const email = formData.get('email') as string
    const password = formData.get('password') as string
    
    await signIn(email, password)
    setIsLoading(false)
  }

  const handleSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsLoading(true)
    
    const formData = new FormData(e.currentTarget)
    const email = formData.get('email') as string
    const password = formData.get('password') as string
    const firstName = formData.get('firstName') as string
    const lastName = formData.get('lastName') as string
    const phone = (formData.get('phone') as string) || undefined
    
    await signUp(email, password, firstName, lastName, phone)
    setIsLoading(false)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Header */}
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <div className="bg-primary rounded-full p-3">
              <GraduationCap className="h-8 w-8 text-primary-foreground" />
            </div>
          </div>
          <h1 className="text-3xl font-bold text-foreground">IAI Compétences</h1>
          <p className="text-muted-foreground mt-2">Plateforme d'apprentissage en ligne</p>
        </div>

        {showResetPassword ? (
          <Card>
            <CardHeader>
              <CardTitle>Réinitialisation du mot de passe</CardTitle>
              <CardDescription>
                {resetSent 
                  ? 'Vérifiez votre boîte mail pour le lien de réinitialisation.'
                  : 'Entrez votre adresse email pour recevoir un lien de réinitialisation.'
                }
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!resetSent ? (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="reset-email">Email</Label>
                    <Input
                      id="reset-email"
                      type="email"
                      placeholder="votre@email.com"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex flex-col space-y-2">
                    <Button type="submit" className="w-full" disabled={isLoading}>
                      {isLoading ? 'Envoi en cours...' : 'Envoyer le lien de réinitialisation'}
                    </Button>
                    <Button 
                      type="button" 
                      variant="outline" 
                      className="w-full"
                      onClick={() => {
                        setShowResetPassword(false)
                        setResetSent(false)
                        setResetEmail('')
                      }}
                    >
                      Retour à la connexion
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 bg-green-50 text-green-700 rounded-md">
                    Si un compte correspond à cette adresse email, vous recevrez un lien pour réinitialiser votre mot de passe.
                  </div>
                  <Button 
                    type="button" 
                    className="w-full"
                    onClick={() => {
                      setShowResetPassword(false)
                      setResetSent(false)
                      setResetEmail('')
                    }}
                  >
                    Retour à la connexion
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <Tabs defaultValue="signin" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Connexion</TabsTrigger>
                <TabsTrigger value="signup">Inscription</TabsTrigger>
              </TabsList>
              
              <TabsContent value="signin">
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="votre@email.com"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Mot de passe</Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      placeholder="Votre mot de passe"
                      required
                    />
                  </div>
                  <div className="space-y-4">
                    <Button 
                      type="submit" 
                      className="w-full"
                      disabled={isLoading}
                    >
                      {isLoading ? 'Connexion...' : 'Se connecter'}
                    </Button>
                    <div className="text-center">
                      <button 
                        type="button" 
                        className="text-sm text-primary hover:underline"
                        onClick={() => setShowResetPassword(true)}
                      >
                        Mot de passe oublié ?
                      </button>
                    </div>
                  </div>
                </form>
              </TabsContent>
              
              <TabsContent value="signup">
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">Prénom</Label>
                      <Input
                        id="firstName"
                        name="firstName"
                        type="text"
                        placeholder="Jean"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Nom</Label>
                      <Input
                        id="lastName"
                        name="lastName"
                        type="text"
                        placeholder="Dupont"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Numéro de téléphone</Label>
                    <Input
                      id="phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      required
                      pattern="^\+?[1-9]\d{7,14}$"
                      title="Format international (E.164). Ex: +22507123456, +221770000000"
                      placeholder="Ex: +22507123456"
                    />
                    <p className="text-xs text-muted-foreground">Utilisez le format international: + indicatif pays puis numéro (sans espaces).</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="votre@email.com"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Mot de passe</Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      placeholder="Minimum 6 caractères"
                      required
                      minLength={6}
                    />
                  </div>
                  <Button 
                    type="submit" 
                    className="w-full"
                    disabled={isLoading}
                  >
                    {isLoading ? 'Inscription...' : 'Créer un compte'}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </Card>
        )}
          {/* Features */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="space-y-2">
            <BookOpen className="h-8 w-8 mx-auto text-primary" />
            <p className="text-xs text-muted-foreground">Cours interactifs</p>
          </div>
          <div className="space-y-2">
            <Users className="h-8 w-8 mx-auto text-primary" />
            <p className="text-xs text-muted-foreground">Communauté</p>
          </div>
          <div className="space-y-2">
            <GraduationCap className="h-8 w-8 mx-auto text-primary" />
            <p className="text-xs text-muted-foreground">Certifications</p>
          </div>
        </div>
      </div>
    </div>
  )
}