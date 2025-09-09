import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/use-toast'
import { supabase } from '@/integrations/supabase/client'

export default function UpdatePassword() {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const { user, session } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [invalidLink, setInvalidLink] = useState(false)

  useEffect(() => {
    // Vérifier si une session de récupération est bien active; sinon, afficher un message d'erreur.
    let cancelled = false
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return
      if (!data.session && !user && !session) {
        setInvalidLink(true)
      }
    }).catch(() => {
      if (!cancelled) setInvalidLink(true)
    })
    return () => { cancelled = true }
  }, [user, session])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (password !== confirmPassword) {
      toast({
        title: 'Erreur',
        description: 'Les mots de passe ne correspondent pas',
        variant: 'destructive'
      })
      return
    }

    if (password.length < 6) {
      toast({
        title: 'Erreur',
        description: 'Le mot de passe doit contenir au moins 6 caractères',
        variant: 'destructive'
      })
      return
    }

    setLoading(true)
    
    try {
      // Si l'utilisateur est correctement authentifié via le lien de récupération,
      // on peut directement mettre à jour son mot de passe.
      const { error } = await supabase.auth.updateUser({ password })

      if (error) throw error

      toast({
        title: 'Succès',
        description: 'Votre mot de passe a été mis à jour avec succès. Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.'
      })

      // Par sécurité, déconnecter pour forcer une reconnexion avec le nouveau mot de passe
      try { await supabase.auth.signOut() } catch {}

      navigate('/auth')
    } catch (error: any) {
      toast({
        title: 'Erreur',
        description: error.message || 'Une erreur est survenue lors de la mise à jour du mot de passe',
        variant: 'destructive'
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader>
            <CardTitle>Réinitialiser votre mot de passe</CardTitle>
            <CardDescription>
              {invalidLink
                ? 'Lien invalide ou expiré. Veuillez redemander un email de réinitialisation.'
                : 'Entrez votre nouveau mot de passe ci-dessous'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {invalidLink ? (
              <div className="space-y-4">
                <div className="p-4 rounded-md bg-red-50 text-red-700">
                  Le lien de réinitialisation n’est pas valide ou a expiré. Pour des raisons de sécurité, les liens de récupération sont temporaires.
                </div>
                <Button type="button" className="w-full" onClick={() => navigate('/auth')}>
                  Retour à la page d’authentification
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Nouveau mot de passe</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Votre nouveau mot de passe"
                  required
                  minLength={6}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirmez le mot de passe</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirmez votre mot de passe"
                  required
                  minLength={6}
                />
              </div>
              <Button 
                type="submit" 
                className="w-full"
                disabled={loading}
              >
                {loading ? 'Mise à jour en cours...' : 'Mettre à jour le mot de passe'}
              </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
