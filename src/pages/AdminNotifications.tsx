import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import Layout from '@/components/Layout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/use-toast'

interface StudentOption {
  id: string // profile.id
  name: string
  email: string
}

export default function AdminNotifications() {
  const { profile, loading } = useAuth()
  const { toast } = useToast()
  const [students, setStudents] = useState<StudentOption[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const isAdmin = useMemo(() => profile?.role === 'admin', [profile])

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, email, role')
          .eq('role', 'student')
          .order('last_name', { ascending: true })
        if (error) throw error
        const opts: StudentOption[] = (data ?? []).map((p: any) => ({
          id: p.id,
          name: [p.first_name, p.last_name].filter(Boolean).join(' ') || p.email,
          email: p.email
        }))
        setStudents(opts)
      } catch (e: any) {
        toast({ title: 'Erreur', description: "Impossible de charger les étudiants", variant: 'destructive' })
      }
    }
    if (isAdmin) fetchStudents()
  }, [isAdmin, toast])

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  const selectAll = () => setSelectedIds(students.map(s => s.id))
  const clearAll = () => setSelectedIds([])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAdmin) return
    if (!title.trim() || !body.trim()) {
      toast({ title: 'Champs requis', description: 'Titre et message sont obligatoires', variant: 'destructive' })
      return
    }
    if (selectedIds.length === 0) {
      toast({ title: 'Aucun destinataire', description: 'Sélectionnez au moins un étudiant', variant: 'destructive' })
      return
    }
    setSubmitting(true)
    try {
      // Créer la notification (created_by est rempli par trigger SQL)
      const { data: notif, error: nErr } = await (supabase as any)
        .from('notifications')
        .insert({ title, body })
        .select('id')
        .single()
      if (nErr) throw nErr

      // Insérer les destinataires
      const rows = selectedIds.map(id => ({ notification_id: notif.id, profile_id: id }))
      const { error: rErr } = await (supabase as any)
        .from('notification_recipients')
        .insert(rows)
      if (rErr) throw rErr

      toast({ title: 'Notification envoyée', description: `${selectedIds.length} destinataire(s)` })
      setTitle('')
      setBody('')
      setSelectedIds([])
    } catch (e: any) {
      toast({ title: 'Erreur', description: e?.message ?? 'Envoi impossible', variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="p-6">Chargement...</div>
  if (!isAdmin) return <div className="p-6">Accès réservé aux administrateurs.</div>

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Envoyer une notification</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSend} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Titre</label>
                <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Sujet de la notification" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Message</label>
                <textarea
                  className="w-full min-h-[140px] rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={body}
                  onChange={e => setBody(e.target.value)}
                  placeholder="Contenu du message"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Destinataires ({selectedIds.length})</label>
                  <div className="flex gap-2">
                    <Button type="button" variant="secondary" onClick={selectAll}>Tout sélectionner</Button>
                    <Button type="button" variant="ghost" onClick={clearAll}>Tout désélectionner</Button>
                  </div>
                </div>
                <div className="max-h-64 overflow-auto border rounded-md divide-y">
                  {students.map(s => (
                    <label key={s.id} className="flex items-center gap-3 p-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(s.id)}
                        onChange={() => toggleSelect(s.id)}
                      />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">{s.name || s.email}</span>
                        <span className="text-xs text-muted-foreground">{s.email}</span>
                      </div>
                    </label>
                  ))}
                  {students.length === 0 && (
                    <div className="p-3 text-sm text-muted-foreground">Aucun étudiant trouvé.</div>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Envoi...' : 'Envoyer'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  )
}
