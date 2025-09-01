import { useEffect, useMemo, useState } from 'react'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'

interface ProfileRow {
  id: string
  email: string | null
  first_name: string | null
  last_name: string | null
  role: 'admin' | 'instructor' | 'student'
}

export default function AdminUsers() {
  const { profile } = useAuth()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState<ProfileRow[]>([])
  const [edited, setEdited] = useState<Record<string, ProfileRow['role']>>({})

  const isAdmin = profile?.role === 'admin'

  useEffect(() => {
    if (!isAdmin) return
    const load = async () => {
      setLoading(true)
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, first_name, last_name, role')
        .order('created_at', { ascending: false })
      if (error) {
        toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
      } else {
        setRows((data || []) as any)
      }
      setLoading(false)
    }
    load()
  }, [isAdmin, toast])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(r =>
      (r.email || '').toLowerCase().includes(q) ||
      (r.first_name || '').toLowerCase().includes(q) ||
      (r.last_name || '').toLowerCase().includes(q)
    )
  }, [rows, query])

  const saveChanges = async () => {
    const changes = Object.entries(edited)
      .filter(([id, role]) => rows.find(r => r.id === id)?.role !== role)
      .map(([id, role]) => ({ id, role }))
    if (changes.length === 0) {
      toast({ title: 'Aucun changement' })
      return
    }
    try {
      setSaving(true)
      const { error } = await supabase.from('profiles').upsert(changes)
      if (error) throw error
      setRows(rs => rs.map(r => ({ ...r, role: edited[r.id] ?? r.role })))
      setEdited({})
      toast({ title: 'Modifications enregistrées' })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  if (!isAdmin) {
    return (
      <Layout>
        <div className="p-6 max-w-5xl mx-auto">
          <p>Accès refusé.</p>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="p-6 max-w-6xl mx-auto space-y-4">
        <h1 className="text-2xl font-bold">Gestion des utilisateurs</h1>
        <Card>
          <CardHeader>
            <CardTitle>Promouvoir des utilisateurs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="min-w-[260px] flex-1">
                <Label>Recherche</Label>
                <Input placeholder="Nom ou email" value={query} onChange={(e)=>setQuery(e.target.value)} />
              </div>
              <div>
                <Button onClick={saveChanges} disabled={saving || Object.keys(edited).length===0}>
                  {saving ? 'Enregistrement...' : 'Enregistrer les changements'}
                </Button>
              </div>
            </div>

            {loading ? (
              <p>Chargement...</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b">
                      <th className="py-2 pr-3">Nom</th>
                      <th className="py-2 pr-3">Email</th>
                      <th className="py-2 pr-3">Rôle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(u => (
                      <tr key={u.id} className="border-b">
                        <td className="py-2 pr-3">{`${u.first_name ?? ''} ${u.last_name ?? ''}`.trim() || '—'}</td>
                        <td className="py-2 pr-3">{u.email || '—'}</td>
                        <td className="py-2 pr-3">
                          <Select
                            value={edited[u.id] ?? u.role}
                            onValueChange={(v: ProfileRow['role']) => setEdited(prev => ({ ...prev, [u.id]: v }))}
                          >
                            <SelectTrigger className="w-[180px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="student">Etudiant</SelectItem>
                              <SelectItem value="instructor">Instructeur</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>
                      </tr>
                    ))}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-muted-foreground">Aucun utilisateur</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  )
}
