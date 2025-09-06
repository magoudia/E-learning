import { useEffect, useState } from 'react'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'

export default function Profile() {
  const { user, profile } = useAuth()
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)

  const [username, setUsername] = useState<string>('')
  const [avatarUrl, setAvatarUrl] = useState<string>('')
  // Settings
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system')
  const [locale, setLocale] = useState<'fr' | 'en'>('fr')
  const [emailNotifications, setEmailNotifications] = useState<boolean>(true)

  useEffect(() => {
    const load = async () => {
      if (!user || !profile?.id) return
      // Charger profil de base
      const { data, error } = await supabase
        .from('profiles')
        .select('id, avatar_url, email, first_name, last_name, role, username')
        .eq('id', profile.id)
        .maybeSingle()
      if (error) {
        toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
        return
      }
      if (data) {
        setAvatarUrl((data as any).avatar_url ?? '')
        setUsername(((data as any).username ?? '') as string)
      }
      // Charger paramètres utilisateur
      if (profile?.id) {
        const { data: settings, error: setErr } = await supabase
          .from('user_settings')
          .select('theme, locale, email_notifications')
          .eq('profile_id', profile.id)
          .maybeSingle()
        if (setErr && setErr.code !== 'PGRST116') { // ignore no rows
          toast({ title: 'Erreur', description: setErr.message, variant: 'destructive' })
        }
        if (settings) {
          setTheme((settings as any).theme ?? 'system')
          setLocale(((settings as any).locale ?? 'fr') as 'fr' | 'en')
          setEmailNotifications(((settings as any).email_notifications ?? true) as boolean)
        }
      }
    }
    load()
  }, [user, profile?.id])

  const onAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !profile?.id) return
    try {
      setLoading(true)
      const ext = file.name.split('.').pop()?.toLowerCase()
      const filename = `${crypto.randomUUID()}.${ext}`
      const path = `avatars/${filename}`
      // On réutilise le bucket course-thumbnails pour éviter de créer un nouveau bucket
      const { error } = await supabase.storage.from('course-thumbnails').upload(path, file, { upsert: false })
      if (error) throw error
      const { data } = supabase.storage.from('course-thumbnails').getPublicUrl(path)
      const publicUrl = data.publicUrl
      const { error: upErr } = await supabase.from('profiles').update({ avatar_url: publicUrl } as any).eq('id', profile.id)
      if (upErr) throw upErr
      setAvatarUrl(publicUrl)
      toast({ title: 'Avatar mis à jour' })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setLoading(false)
      // clear file input value to allow same file re-upload if needed
      e.currentTarget.value = ''
    }
  }

  const saveUsername = async () => {
    if (!profile?.id) return
    const value = username.trim()
    try {
      setLoading(true)
      const { error } = await supabase.from('profiles').update({ username: value || null } as any).eq('id', profile.id)
      if (error) throw error
      toast({ title: 'Pseudo enregistré' })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  const saveSettings = async () => {
    if (!profile?.id) return
    try {
      setLoading(true)
      // Upsert basé sur profile_id unique
      const payload = {
        profile_id: profile.id,
        theme,
        locale,
        email_notifications: emailNotifications,
      } as any
      const { error } = await supabase.from('user_settings').upsert(payload, { onConflict: 'profile_id' })
      if (error) throw error
      toast({ title: 'Paramètres enregistrés' })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout>
      <div className="container mx-auto max-w-3xl py-6">
        <Card>
          <CardHeader>
            <CardTitle>Mon profil</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label>Avatar</Label>
                <div className="flex items-center gap-4">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Avatar" className="h-16 w-16 rounded-full object-cover border" />
                  ) : (
                    <div className="h-16 w-16 rounded-full border bg-muted" />
                  )}
                  <Input type="file" accept="image/*" onChange={onAvatarChange} disabled={loading} />
                </div>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Pseudo (username)</Label>
                <div className="flex gap-2">
                  <Input value={username} onChange={(e)=>setUsername(e.target.value)} placeholder="Ex: johndoe" />
                  <Button onClick={saveUsername} disabled={loading}>{loading ? 'Enregistrement...' : 'Enregistrer'}</Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Paramètres</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label>Thème</Label>
                <Select value={theme} onValueChange={(v: any)=>setTheme(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="system">Système</SelectItem>
                    <SelectItem value="light">Clair</SelectItem>
                    <SelectItem value="dark">Sombre</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Langue</Label>
                <Select value={locale} onValueChange={(v: any)=>setLocale(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fr">Français</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Notifications par email</Label>
                <div className="flex items-center gap-3">
                  <Switch checked={emailNotifications} onCheckedChange={setEmailNotifications} />
                  <span className="text-sm text-muted-foreground">Recevoir les notifications</span>
                </div>
              </div>
            </div>
            <div className="pt-2">
              <Button onClick={saveSettings} disabled={loading}>{loading ? 'Enregistrement...' : 'Enregistrer les paramètres'}</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  )
}
