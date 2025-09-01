import { useEffect, useState } from 'react'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'

export default function Profile() {
  const { user, profile } = useAuth()
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)

  const [username, setUsername] = useState<string>('')
  const [avatarUrl, setAvatarUrl] = useState<string>('')

  useEffect(() => {
    const load = async () => {
      if (!user) return
      // On sélectionne aussi username même s'il n'est pas dans les types TS générés
      const { data, error } = await supabase
        .from('profiles')
        .select('id, avatar_url, email, first_name, last_name, role, username')
        .eq('id', profile?.id)
        .maybeSingle()
      if (error) {
        toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
        return
      }
      if (data) {
        setAvatarUrl((data as any).avatar_url ?? '')
        setUsername(((data as any).username ?? '') as string)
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
      </div>
    </Layout>
  )
}
