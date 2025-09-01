import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'

interface Lesson { id: string; title: string; duration_minutes: number | null; order_index: number; video_url: string | null; is_free: boolean | null }
interface Module { id: string; title: string; description: string | null; order_index: number; lessons: Lesson[] }

export default function CourseStructureManage() {
  const { id } = useParams()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [courseTitle, setCourseTitle] = useState('')
  const [instructorId, setInstructorId] = useState<string>('')
  const [modules, setModules] = useState<Module[]>([])

  const canEdit = useMemo(() => {
    if (!profile) return false
    return profile.role === 'admin' || (instructorId && profile.id === instructorId)
  }, [profile, instructorId])

  useEffect(() => {
    const load = async () => {
      if (!id) return
      setLoading(true)
      const { data: course, error: cErr } = await supabase
        .from('courses')
        .select('id, title, instructor_id')
        .eq('id', id)
        .single()
      if (cErr) {
        toast({ title: 'Erreur', description: cErr.message, variant: 'destructive' })
        setLoading(false)
        return
      }
      setCourseTitle(course.title)
      setInstructorId(course.instructor_id)

      const { data: mods } = await supabase
        .from('modules')
        .select('id, title, description, order_index, lessons ( id, title, duration_minutes, order_index, video_url, is_free )')
        .eq('course_id', id)
      const mapped: Module[] = (mods || [])
        .sort((a: any,b: any)=>a.order_index-b.order_index)
        .map((m: any) => ({
          id: m.id,
          title: m.title,
          description: m.description ?? null,
          order_index: m.order_index,
          lessons: (m.lessons || []).sort((a: any,b: any)=>a.order_index-b.order_index).map((l: any) => ({
            id: l.id,
            title: l.title,
            duration_minutes: l.duration_minutes ?? null,
            order_index: l.order_index,
            video_url: l.video_url ?? null,
            is_free: l.is_free ?? null,
          }))
        }))
      setModules(mapped)
      setLoading(false)
    }
    load()
  }, [id, toast])

  const addModule = async () => {
    if (!id) return
    const nextIndex = (modules[modules.length - 1]?.order_index ?? 0) + 1
    const title = prompt('Titre du module ?')?.trim()
    if (!title) return
    const { data, error } = await supabase.from('modules').insert({ course_id: id, title, order_index: nextIndex }).select('id, title, description, order_index').single()
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setModules([...modules, { id: data.id, title: data.title, description: data.description, order_index: data.order_index, lessons: [] }])
  }

  const renameModule = async (mid: string) => {
    const title = prompt('Nouveau titre ?')?.trim()
    if (!title) return
    const { error } = await supabase.from('modules').update({ title }).eq('id', mid)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setModules(mods => mods.map(m => m.id === mid ? { ...m, title } : m))
  }

  const deleteModule = async (mid: string) => {
    if (!confirm('Supprimer ce module et toutes ses leçons ?')) return
    const { error } = await supabase.from('modules').delete().eq('id', mid)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setModules(mods => mods.filter(m => m.id !== mid))
  }

  const moveModule = async (mid: string, dir: -1 | 1) => {
    const idx = modules.findIndex(m => m.id === mid)
    const targetIdx = idx + dir
    if (idx < 0 || targetIdx < 0 || targetIdx >= modules.length) return
    const a = modules[idx]
    const b = modules[targetIdx]
    const { error: e1 } = await supabase.from('modules').update({ order_index: b.order_index }).eq('id', a.id)
    const { error: e2 } = await supabase.from('modules').update({ order_index: a.order_index }).eq('id', b.id)
    if (e1 || e2) return toast({ title: 'Erreur', description: (e1||e2)?.message, variant: 'destructive' })
    const copy = [...modules]
    copy[idx] = b
    copy[targetIdx] = a
    setModules(copy)
  }

  const addLesson = async (mid: string) => {
    const title = prompt('Titre de la leçon ?')?.trim()
    if (!title) return
    const nextIndex = ((modules.find(m => m.id === mid)?.lessons.slice(-1)[0]?.order_index) ?? 0) + 1
    const { data, error } = await supabase
      .from('lessons')
      .insert({ module_id: mid, title, order_index: nextIndex })
      .select('id, title, duration_minutes, order_index, video_url, is_free')
      .single()
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setModules(ms => ms.map(m => m.id === mid ? { ...m, lessons: [...m.lessons, { ...data }] } : m))
  }

  const updateLesson = async (lid: string, fields: Partial<Lesson>) => {
    const { error } = await supabase.from('lessons').update(fields).eq('id', lid)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setModules(ms => ms.map(m => ({ ...m, lessons: m.lessons.map(l => l.id === lid ? { ...l, ...fields } as Lesson : l) })))
  }

  const deleteLesson = async (lid: string) => {
    if (!confirm('Supprimer cette leçon ?')) return
    const { error } = await supabase.from('lessons').delete().eq('id', lid)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setModules(ms => ms.map(m => ({ ...m, lessons: m.lessons.filter(l => l.id !== lid) })))
  }

  const moveLesson = async (mid: string, lid: string, dir: -1 | 1) => {
    const mod = modules.find(m => m.id === mid)
    if (!mod) return
    const idx = mod.lessons.findIndex(l => l.id === lid)
    const targetIdx = idx + dir
    if (idx < 0 || targetIdx < 0 || targetIdx >= mod.lessons.length) return
    const a = mod.lessons[idx]
    const b = mod.lessons[targetIdx]
    const { error: e1 } = await supabase.from('lessons').update({ order_index: b.order_index }).eq('id', a.id)
    const { error: e2 } = await supabase.from('lessons').update({ order_index: a.order_index }).eq('id', b.id)
    if (e1 || e2) return toast({ title: 'Erreur', description: (e1||e2)?.message, variant: 'destructive' })
    setModules(ms => ms.map(m => m.id !== mid ? m : { ...m, lessons: m.lessons.map((l, i) => i === idx ? b : i === targetIdx ? a : l) }))
  }

  if (loading) return (
    <Layout>
      <div className="p-8 max-w-5xl mx-auto">Chargement...</div>
    </Layout>
  )

  if (!canEdit) return (
    <Layout>
      <div className="p-8 max-w-5xl mx-auto">Accès refusé.</div>
    </Layout>
  )

  return (
    <Layout>
      <div className="p-8 space-y-6 max-w-5xl mx-auto">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Gérer le cours: {courseTitle}</h1>
          <Button variant="outline" onClick={() => navigate(`/courses/${id}`)}>Aperçu</Button>
        </div>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Modules</CardTitle>
            <Button onClick={addModule}>Ajouter un module</Button>
          </CardHeader>
          <CardContent className="space-y-6">
            {modules.length === 0 && <p>Aucun module.</p>}
            {modules.map((m) => (
              <div key={m.id} className="rounded border p-4 space-y-3">
                <div className="flex items-center gap-2 justify-between">
                  <div className="font-semibold">{m.title}</div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => moveModule(m.id, -1)}>Monter</Button>
                    <Button size="sm" variant="outline" onClick={() => moveModule(m.id, 1)}>Descendre</Button>
                    <Button size="sm" variant="outline" onClick={() => renameModule(m.id)}>Renommer</Button>
                    <Button size="sm" variant="destructive" onClick={() => deleteModule(m.id)}>Supprimer</Button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="text-sm text-muted-foreground">Leçons</div>
                  <Button size="sm" onClick={() => addLesson(m.id)}>Ajouter une leçon</Button>
                </div>

                <div className="space-y-2">
                  {m.lessons.length === 0 && <p className="text-sm">Aucune leçon.</p>}
                  {m.lessons.map((l) => (
                    <div key={l.id} className="rounded border p-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="font-medium">{l.title}</div>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => moveLesson(m.id, l.id, -1)}>Monter</Button>
                          <Button size="sm" variant="outline" onClick={() => moveLesson(m.id, l.id, 1)}>Descendre</Button>
                          <Button size="sm" variant="destructive" onClick={() => deleteLesson(l.id)}>Supprimer</Button>
                        </div>
                      </div>

                      <div className="grid md:grid-cols-3 gap-3">
                        <div>
                          <Label htmlFor={`t-${l.id}`}>Titre</Label>
                          <Input id={`t-${l.id}`} value={l.title} onChange={(e)=>updateLesson(l.id, { title: e.target.value })} />
                        </div>
                        <div>
                          <Label htmlFor={`d-${l.id}`}>Durée (min)</Label>
                          <Input id={`d-${l.id}`} type="number" min={0} value={l.duration_minutes ?? 0} onChange={(e)=>updateLesson(l.id, { duration_minutes: Number(e.target.value) })} />
                        </div>
                        <div>
                          <Label htmlFor={`v-${l.id}`}>Vidéo URL</Label>
                          <Input id={`v-${l.id}`} value={l.video_url ?? ''} onChange={(e)=>updateLesson(l.id, { video_url: e.target.value })} />
                        </div>
                      </div>
                      <div>
                        <Label htmlFor={`c-${l.id}`}>Contenu</Label>
                        <Textarea id={`c-${l.id}`} placeholder="Contenu/description de la leçon" defaultValue={''} onBlur={(e)=>updateLesson(l.id, { content: (e.target as HTMLTextAreaElement).value } as any)} />
                        <p className="text-xs text-muted-foreground mt-1">Astuce: collez un plan ou la description; l'enregistrement se fait lors du changement de focus des champs.</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </Layout>
  )
}
