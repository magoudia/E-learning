import { useEffect, useState } from 'react'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'

interface Category { id: string; name: string; description: string | null; color: string | null }

export default function AdminCategories() {
  const { profile } = useAuth()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [categories, setCategories] = useState<Category[]>([])

  const [form, setForm] = useState({ name: '', description: '', color: '' })
  const [saving, setSaving] = useState(false)

  const isAdmin = profile?.role === 'admin'

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      const { data, error } = await supabase.from('categories').select('id, name, description, color').order('name')
      if (error) toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
      setCategories(data || [])
      setLoading(false)
    }
    load()
  }, [toast])

  const createCategory = async () => {
    if (!form.name.trim()) return
    try {
      setSaving(true)
      const { data, error } = await supabase
        .from('categories')
        .insert({ name: form.name.trim(), description: form.description || null, color: form.color || null })
        .select('id, name, description, color')
        .single()
      if (error) throw error
      setCategories(prev => [...prev, data as any])
      setForm({ name: '', description: '', color: '' })
      toast({ title: 'Catégorie créée' })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  const updateCategory = async (id: string, patch: Partial<Category>) => {
    const { error } = await supabase.from('categories').update(patch).eq('id', id)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setCategories(prev => prev.map(c => c.id === id ? { ...c, ...patch } as Category : c))
  }

  const deleteCategory = async (id: string) => {
    if (!confirm('Supprimer cette catégorie ?')) return
    const { error } = await supabase.from('categories').delete().eq('id', id)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setCategories(prev => prev.filter(c => c.id !== id))
  }

  if (!isAdmin) {
    return (
      <Layout>
        <div className="p-8 max-w-5xl mx-auto">Accès réservé aux administrateurs.</div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="p-8 space-y-6 max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold">Catégories</h1>

        <Card>
          <CardHeader>
            <CardTitle>Créer une catégorie</CardTitle>
          </CardHeader>
          <CardContent className="grid md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="name">Nom</Label>
              <Input id="name" value={form.name} onChange={(e)=>setForm(f=>({...f, name: e.target.value}))} />
            </div>
            <div>
              <Label htmlFor="desc">Description</Label>
              <Input id="desc" value={form.description} onChange={(e)=>setForm(f=>({...f, description: e.target.value}))} />
            </div>
            <div>
              <Label htmlFor="color">Couleur (hex)</Label>
              <Input id="color" placeholder="#00AAFF" value={form.color} onChange={(e)=>setForm(f=>({...f, color: e.target.value}))} />
            </div>
            <div className="md:col-span-3">
              <Button onClick={createCategory} disabled={saving || !form.name.trim()}>{saving ? 'Création...' : 'Créer'}</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Liste</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <p>Chargement...</p>
            ) : categories.length === 0 ? (
              <p>Aucune catégorie.</p>
            ) : (
              categories.map(c => (
                <div key={c.id} className="grid md:grid-cols-5 items-center gap-3 border rounded p-3">
                  <Input value={c.name} onChange={(e)=>updateCategory(c.id, { name: e.target.value })} />
                  <Input value={c.description ?? ''} onChange={(e)=>updateCategory(c.id, { description: e.target.value })} />
                  <Input value={c.color ?? ''} onChange={(e)=>updateCategory(c.id, { color: e.target.value })} />
                  <div className="h-9 rounded" style={{ background: c.color || '#ddd' }} />
                  <div className="flex justify-end">
                    <Button variant="destructive" onClick={()=>deleteCategory(c.id)}>Supprimer</Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  )
}
