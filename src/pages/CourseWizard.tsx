import { useEffect, useMemo, useState } from 'react'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { useToast } from '@/hooks/use-toast'
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'

interface Category { id: string; name: string }
interface Instructor { id: string; email: string; first_name: string | null; last_name: string | null }
interface Module { id: string; title: string; description: string | null; order_index: number; lessons: Lesson[] }
interface Lesson { id: string; title: string; duration_minutes: number | null; order_index: number; video_url: string | null; is_free: boolean | null; content?: string | null; pdf_url?: string | null }

export default function CourseWizard() {
  const { profile, user } = useAuth()
  const { toast } = useToast()

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [categories, setCategories] = useState<Category[]>([])
  const [instructors, setInstructors] = useState<Instructor[]>([])

  const [courseId, setCourseId] = useState<string | null>(null)
  const [savingDetails, setSavingDetails] = useState(false)

  // Course fields
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState<string>('')
  const [instructorId, setInstructorId] = useState<string>('')
  const [price, setPrice] = useState<number>(0)
  const [level, setLevel] = useState<string>('beginner')
  const [durationHours, setDurationHours] = useState<number>(0)
  const [isPublished, setIsPublished] = useState<boolean>(false)
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('')

  // Program state
  const [modules, setModules] = useState<Module[]>([])

  const isAdmin = profile?.role === 'admin'
  const isInstructor = profile?.role === 'instructor'

  const canProceedDetails = useMemo(() => {
    if (!title.trim()) return false
    if (isAdmin && !instructorId) return false
    return !uploading
  }, [title, instructorId, isAdmin, uploading])

  useEffect(() => {
    const init = async () => {
      const [{ data: cats }, { data: instrs }] = await Promise.all([
        supabase.from('categories').select('id, name').order('name'),
        supabase.from('profiles').select('id, email, first_name, last_name, role').eq('role', 'instructor').order('email'),
      ])
      setCategories(cats || [])
      setInstructors((instrs || []).map((p: any) => ({ id: p.id, email: p.email, first_name: p.first_name, last_name: p.last_name })))

      if (isInstructor && profile?.id) setInstructorId(profile.id)
    }
    init()
  }, [isInstructor, profile?.id])

  const uploadPdf = async (lessonId: string, moduleId: string, file: File) => {
    try {
      setUploading(true)
      const ext = file.name.split('.').pop()?.toLowerCase()
      if (ext !== 'pdf') throw new Error('Veuillez sélectionner un fichier PDF (.pdf)')
      const filename = `${crypto.randomUUID()}.${ext}`
      const path = `pdfs/${filename}`
      const { error } = await supabase.storage.from('lesson-files').upload(path, file, { upsert: false, contentType: 'application/pdf' })
      if (error) throw error
      const { data } = supabase.storage.from('lesson-files').getPublicUrl(path)
      const url = data.publicUrl
      const { error: upErr } = await supabase.from('lessons').update({ pdf_url: url } as any).eq('id', lessonId)
      if (upErr) throw upErr
      setModules(ms => ms.map(mm => mm.id !== moduleId ? mm : {
        ...mm,
        lessons: mm.lessons.map(ll => ll.id !== lessonId ? ll : { ...ll, pdf_url: url })
      }))
      toast({ title: 'PDF chargé' })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setUploading(false)
    }
  }

  const saveCourseDetails = async () => {
    if (!courseId) {
      toast({ title: 'Créer le cours d\'abord', description: 'Créez le cours avant d\'enregistrer les détails.', variant: 'destructive' })
      return
    }
    try {
      setSavingDetails(true)
      const payload: any = {
        title: title.trim(),
        description: description || null,
        instructor_id: instructorId || null,
        category_id: categoryId || null,
        thumbnail_url: thumbnailUrl || null,
        price: price || 0,
        level,
        duration_hours: durationHours || 0,
        is_published: isPublished,
      }
      const { error } = await supabase.from('courses').update(payload).eq('id', courseId)
      if (error) throw error
      toast({ title: 'Modifications enregistrées' })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setSavingDetails(false)
    }
  }

  // Drag & Drop helpers
  function SortableItem({ id, children }: { id: string; children: (drag: { attributes: any; listeners: any }) => React.ReactNode }) {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id })
    const style: React.CSSProperties = {
      transform: CSS.Transform.toString(transform),
      transition,
    }
    return (
      <div ref={setNodeRef} style={style}>
        {children({ attributes, listeners })}
      </div>
    )
  }

  const onModulesDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = modules.findIndex(m => m.id === active.id)
    const newIndex = modules.findIndex(m => m.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return
    const reordered = arrayMove(modules, oldIndex, newIndex).map((m, idx) => ({ ...m, order_index: idx }))
    setModules(reordered)
    // persist order indexes
    await Promise.all(
      reordered.map(m =>
        supabase.from('modules').update({ order_index: m.order_index }).eq('id', m.id)
      )
    )
  }

  const onLessonsDragEnd = (mid: string) => async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const mIdx = modules.findIndex(m => m.id === mid)
    if (mIdx === -1) return
    const ls = modules[mIdx].lessons
    const oldIndex = ls.findIndex(l => l.id === active.id)
    const newIndex = ls.findIndex(l => l.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return
    const reorderedLessons = arrayMove(ls, oldIndex, newIndex).map((l, idx) => ({ ...l, order_index: idx }))
    setModules(ms => ms.map((mm, i) => i !== mIdx ? mm : { ...mm, lessons: reorderedLessons }))
    await Promise.all(
      reorderedLessons.map(l =>
        supabase.from('lessons').update({ order_index: l.order_index }).eq('id', l.id)
      )
    )
  }

  const renameLesson = async (lid: string, mid: string) => {
    const m = modules.find(mm => mm.id === mid)
    const current = m?.lessons.find(l => l.id === lid)
    const title = prompt('Nouveau titre de la leçon ?', current?.title ?? '')?.trim()
    if (!title) return
    const { error } = await supabase.from('lessons').update({ title }).eq('id', lid)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setModules(ms => ms.map(mm => mm.id !== mid ? mm : { ...mm, lessons: mm.lessons.map(l => l.id !== lid ? l : { ...l, title }) }))
  }

  const deleteLesson = async (lid: string, mid: string) => {
    if (!confirm('Supprimer cette leçon ?')) return
    const { error } = await supabase.from('lessons').delete().eq('id', lid)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setModules(ms => ms.map(mm => mm.id !== mid ? mm : { ...mm, lessons: mm.lessons.filter(l => l.id !== lid) }))
  }

  const moveLesson = async (mid: string, lid: string, direction: 'up' | 'down') => {
    const mIdx = modules.findIndex(m => m.id === mid)
    if (mIdx === -1) return
    const lessons = modules[mIdx].lessons
    const idx = lessons.findIndex(l => l.id === lid)
    const swapWith = direction === 'up' ? idx - 1 : idx + 1
    if (idx === -1 || swapWith < 0 || swapWith >= lessons.length) return
    const a = lessons[idx]
    const b = lessons[swapWith]
    const lesResults = await Promise.all([
      supabase.from('lessons').update({ order_index: b.order_index }).eq('id', a.id),
      supabase.from('lessons').update({ order_index: a.order_index }).eq('id', b.id),
    ])
    const lesError = lesResults.find(r => r.error)?.error
    if (lesError) return toast({ title: 'Erreur', description: lesError.message, variant: 'destructive' })
    const newLessons = [...lessons]
    newLessons[idx] = { ...b }
    newLessons[swapWith] = { ...a }
    setModules(ms => ms.map((mm, i) => i !== mIdx ? mm : { ...mm, lessons: newLessons }))
  }

  const uploadImage = async (file: File) => {
    try {
      setUploading(true)
      const ext = file.name.split('.').pop()?.toLowerCase()
      const filename = `${crypto.randomUUID()}.${ext}`
      const path = `thumbnails/${filename}`
      const { error } = await supabase.storage.from('course-thumbnails').upload(path, file, { upsert: false })
      if (error) throw error
      const { data } = supabase.storage.from('course-thumbnails').getPublicUrl(path)
      setThumbnailUrl(data.publicUrl)
      toast({ title: 'Image chargée' })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setUploading(false)
    }
  }

  const createCourse = async () => {
    if (!user) return
    if (!canProceedDetails) return
    try {
      setLoading(true)
      const payload: any = {
        title: title.trim(),
        description: description || null,
        instructor_id: instructorId,
        category_id: categoryId || null,
        thumbnail_url: thumbnailUrl || null,
        price: price || 0,
        level,
        duration_hours: durationHours || 0,
        is_published: isPublished,
      }
      const { data, error } = await supabase.from('courses').insert(payload).select('id').single()
      if (error) throw error
      setCourseId(data.id)
      toast({ title: 'Cours créé' })
      setStep(2)
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  const addLesson = async (mid: string) => {
    const title = prompt('Titre de la leçon ?')?.trim()
    if (!title) return
    const nextIndex = ((modules.find(m => m.id === mid)?.lessons.slice(-1)[0]?.order_index) ?? 0) + 1
    const { data, error } = await supabase
      .from('lessons')
      .insert({ module_id: mid, title, order_index: nextIndex })
      .select('id, title, duration_minutes, order_index, video_url, is_free, pdf_url')
      .single()
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    if (!data || typeof data !== 'object') {
      return toast({ title: 'Erreur', description: 'Insertion de la leçon: données invalides retournées.', variant: 'destructive' })
    }
    const newLesson = data as Lesson
    setModules(ms => ms.map(m => m.id === mid ? { ...m, lessons: [...m.lessons, { ...newLesson }] } : m))
  }

  const addModule = async () => {
    if (!courseId) return
    const title = prompt('Titre du module ?')?.trim()
    if (!title) return
    const nextIndex = (modules[modules.length - 1]?.order_index ?? 0) + 1
    const { data, error } = await supabase.from('modules').insert({ course_id: courseId, title, order_index: nextIndex }).select('id, title, description, order_index').single()
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setModules([...modules, { id: data.id, title: data.title, description: data.description, order_index: data.order_index, lessons: [] }])
  }

  const renameModule = async (mid: string) => {
    const current = modules.find(m => m.id === mid)
    const title = prompt('Nouveau titre du module ?', current?.title ?? '')?.trim()
    if (!title) return
    const { error } = await supabase.from('modules').update({ title }).eq('id', mid)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setModules(ms => ms.map(m => m.id === mid ? { ...m, title } : m))
  }

  const deleteModule = async (mid: string) => {
    if (!confirm('Supprimer ce module et toutes ses leçons ?')) return
    const { error } = await supabase.from('modules').delete().eq('id', mid)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setModules(ms => ms.filter(m => m.id !== mid))
  }

  const moveModule = async (mid: string, direction: 'up' | 'down') => {
    const idx = modules.findIndex(m => m.id === mid)
    if (idx === -1) return
    const swapWith = direction === 'up' ? idx - 1 : idx + 1
    if (swapWith < 0 || swapWith >= modules.length) return
    const a = modules[idx]
    const b = modules[swapWith]
    // swap order_index in DB
    const modResults = await Promise.all([
      supabase.from('modules').update({ order_index: b.order_index }).eq('id', a.id),
      supabase.from('modules').update({ order_index: a.order_index }).eq('id', b.id),
    ])
    const modError = modResults.find(r => r.error)?.error
    if (modError) return toast({ title: 'Erreur', description: modError.message, variant: 'destructive' })
    // swap locally
    const copy = [...modules]
    copy[idx] = { ...b }
    copy[swapWith] = { ...a }
    setModules(copy)
  }

  const publishCourse = async () => {
    if (!courseId) return
    try {
      // Validation
      if (modules.length === 0) {
        toast({ title: 'Programme requis', description: 'Ajoutez au moins un module.', variant: 'destructive' })
        return
      }
      if (modules.some(m => m.lessons.length === 0)) {
        toast({ title: 'Leçons requises', description: 'Chaque module doit contenir au moins une leçon.', variant: 'destructive' })
        return
      }
      setLoading(true)
      const { error } = await supabase.from('courses').update({ is_published: true }).eq('id', courseId)
      if (error) throw error
      toast({ title: 'Cours publié', description: 'Votre cours est visible sur la page des cours.' })
      setStep(3)
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout>
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold">Assistant de création de cours</h1>

        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Étape 1 — Détails du cours</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="title">Titre</Label>
                  <Input id="title" value={title} onChange={(e)=>setTitle(e.target.value)} placeholder="Ex: Développement Web" />
                </div>
                <div>
                  <Label htmlFor="level">Niveau</Label>
                  <Select value={level} onValueChange={setLevel}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Débutant</SelectItem>
                      <SelectItem value="intermediate">Intermédiaire</SelectItem>
                      <SelectItem value="advanced">Avancé</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="category">Catégorie</Label>
                  <Select value={categoryId || 'none'} onValueChange={(v)=>setCategoryId(v==='none' ? '' : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Aucune" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Aucune</SelectItem>
                      {categories.map(c => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="instructor">Instructeur</Label>
                  <Select value={instructorId || 'none'} onValueChange={(v)=>setInstructorId(v==='none' ? '' : v)} disabled={isInstructor}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choisir" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Choisir</SelectItem>
                      {instructors.map(i => (
                        <SelectItem key={i.id} value={i.id}>{`${i.first_name ?? ''} ${i.last_name ?? ''}`.trim() || i.email}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="price">Prix</Label>
                  <Input id="price" type="number" min={0} value={price} onChange={(e)=>setPrice(Number(e.target.value))} />
                </div>
                <div>
                  <Label htmlFor="duration">Durée (heures)</Label>
                  <Input id="duration" type="number" min={0} value={durationHours} onChange={(e)=>setDurationHours(Number(e.target.value))} />
                </div>
              </div>
              <div>
                <Label htmlFor="desc">Description</Label>
                <Textarea id="desc" value={description} onChange={(e)=>setDescription(e.target.value)} rows={5} />
              </div>
              <div className="grid md:grid-cols-2 gap-4 items-end">
                <div>
                  <Label>Image de couverture</Label>
                  <Input type="url" placeholder="https://..." value={thumbnailUrl} onChange={(e)=>setThumbnailUrl(e.target.value)} />
                  {thumbnailUrl && <img src={thumbnailUrl} alt="cover" className="mt-2 h-28 rounded border object-cover" />}
                </div>
                <div>
                  <Label>Télécharger une image</Label>
                  <Input type="file" accept="image/*" onChange={(e)=>{ const f=e.target.files?.[0]; if (f) uploadImage(f) }} />
                </div>
              </div>
              <div className="flex gap-2">
                <Button onClick={createCourse} disabled={!canProceedDetails || loading || uploading}>{loading ? 'Création...' : 'Créer et passer au programme'}</Button>
                <Button variant="outline" onClick={saveCourseDetails} disabled={!courseId || savingDetails}>
                  {savingDetails ? 'Enregistrement...' : 'Enregistrer'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle>Étape 2 — Programme</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-sm text-muted-foreground">Course ID: {courseId}</div>
                <Button onClick={addModule}>Ajouter un module</Button>
              </div>

              {modules.length === 0 && <p>Aucun module. Ajoutez le premier module.</p>}

              <div className="space-y-4">
                <DndContext collisionDetection={closestCenter} onDragEnd={onModulesDragEnd}>
                  <SortableContext items={modules.map(m => m.id)} strategy={verticalListSortingStrategy}>
                    {modules.map((m, idx) => (
                      <SortableItem key={m.id} id={m.id}>
                        {({ attributes, listeners }) => (
                          <div className="border rounded p-3 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <button className="p-1 cursor-grab text-muted-foreground hover:text-foreground" aria-label="Réordonner" {...attributes} {...listeners}>
                                  <GripVertical className="h-4 w-4" />
                                </button>
                                <div className="font-semibold select-none">{m.title}</div>
                              </div>
                              <div className="flex gap-2">
                                <Button size="sm" variant="outline" onClick={()=>moveModule(m.id, 'up')} disabled={idx===0}>Monter</Button>
                                <Button size="sm" variant="outline" onClick={()=>moveModule(m.id, 'down')} disabled={idx===modules.length-1}>Descendre</Button>
                                <Button size="sm" variant="outline" onClick={()=>renameModule(m.id)}>Renommer</Button>
                                <Button size="sm" variant="destructive" onClick={()=>deleteModule(m.id)}>Supprimer</Button>
                              </div>
                            </div>
                            <div className="flex justify-between items-center">
                              <div className="text-sm text-muted-foreground">Leçons</div>
                              <Button size="sm" onClick={()=>addLesson(m.id)}>Ajouter une leçon</Button>
                            </div>
                            <div className="space-y-2">
                              {m.lessons.length === 0 && <p className="text-sm">Aucune leçon.</p>}
                              <DndContext collisionDetection={closestCenter} onDragEnd={onLessonsDragEnd(m.id)}>
                                <SortableContext items={m.lessons.map(l => l.id)} strategy={verticalListSortingStrategy}>
                                  {m.lessons.map((l, li) => (
                                    <SortableItem key={l.id} id={l.id}>
                                      {({ attributes: la, listeners: ll }) => (
                                        <div className="rounded border p-3 space-y-3">
                                          <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                              <button className="p-1 cursor-grab text-muted-foreground hover:text-foreground" aria-label="Réordonner la leçon" {...la} {...ll}>
                                                <GripVertical className="h-4 w-4" />
                                              </button>
                                              <div className="font-medium select-none">{l.title}</div>
                                            </div>
                                            <div className="flex gap-2">
                                              <Button size="sm" variant="outline" onClick={()=>moveLesson(m.id, l.id, 'up')} disabled={li===0}>Monter</Button>
                                              <Button size="sm" variant="outline" onClick={()=>moveLesson(m.id, l.id, 'down')} disabled={li===m.lessons.length-1}>Descendre</Button>
                                              <Button size="sm" variant="outline" onClick={()=>renameLesson(l.id, m.id)}>Renommer</Button>
                                              <Button size="sm" variant="destructive" onClick={()=>deleteLesson(l.id, m.id)}>Supprimer</Button>
                                            </div>
                                          </div>
                                          <div className="grid md:grid-cols-4 gap-3">
                                            <div>
                                              <Label>Durée (min)</Label>
                                              <Input type="number" min={0} value={l.duration_minutes ?? 0} onChange={(e)=>{
                                                const v = Number(e.target.value)
                                                supabase.from('lessons').update({ duration_minutes: v }).eq('id', l.id)
                                                setModules(ms=>ms.map(mm=>mm.id!==m.id?mm:{...mm, lessons:mm.lessons.map(lll=>lll.id!==l.id?lll:{...lll, duration_minutes:v})}))
                                              }} />
                                            </div>
                                            <div>
                                              <Label>Vidéo URL</Label>
                                              <Input value={l.video_url ?? ''} onChange={(e)=>{
                                                const v=e.target.value
                                                supabase.from('lessons').update({ video_url: v }).eq('id', l.id)
                                                setModules(ms=>ms.map(mm=>mm.id!==m.id?mm:{...mm, lessons:mm.lessons.map(lll=>lll.id!==l.id?lll:{...lll, video_url:v})}))
                                              }} />
                                            </div>
                                            <div>
                                              <Label>PDF URL</Label>
                                              <Input value={l.pdf_url ?? ''} onChange={(e)=>{
                                                const v = e.target.value
                                                supabase.from('lessons').update({ pdf_url: v } as any).eq('id', l.id)
                                                setModules(ms=>ms.map(mm=>mm.id!==m.id?mm:{...mm, lessons:mm.lessons.map(lll=>lll.id!==l.id?lll:{...lll, pdf_url:v})}))
                                              }} />
                                              <div className="mt-2">
                                                <Input type="file" accept="application/pdf" onChange={(e)=>{ const f=e.target.files?.[0]; if (f) uploadPdf(l.id, m.id, f) }} />
                                              </div>
                                            </div>
                                            <div>
                                              <Label>Contenu</Label>
                                              <Textarea defaultValue={l.content ?? ''} onBlur={(e)=>{
                                                const v=(e.target as HTMLTextAreaElement).value
                                                supabase.from('lessons').update({ content: v }).eq('id', l.id)
                                              }} />
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-2 pt-6">
                                            <Checkbox id={`free-${l.id}`} checked={!!l.is_free} onCheckedChange={(checked)=>{
                                              const v = !!checked
                                              supabase.from('lessons').update({ is_free: v }).eq('id', l.id)
                                              setModules(ms=>ms.map(mm=>mm.id!==m.id?mm:{...mm, lessons:mm.lessons.map(lll=>lll.id!==l.id?lll:{...lll, is_free:v})}))
                                            }} />
                                            <Label htmlFor={`free-${l.id}`}>Leçon gratuite</Label>
                                          </div>
                                        </div>
                                      )}
                                    </SortableItem>
                                  ))}
                                </SortableContext>
                              </DndContext>
                            </div>
                          </div>
                        )}
                      </SortableItem>
                    ))}
                  </SortableContext>
                </DndContext>
              </div>

              <div className="flex justify-end">
                <Button onClick={publishCourse} disabled={loading}>{loading ? 'Publication...' : 'Publier le cours'}</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 3 && (
          <Card>
            <CardHeader>
              <CardTitle>Étape 3 — Terminé</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p>Votre cours a été créé et publié.</p>
              <div className="flex gap-2">
                <Button asChild>
                  <a href={`/courses/${courseId}`}>
                    Voir le cours
                  </a>
                </Button>
                <Button asChild variant="outline">
                  <a href="/courses">
                    Voir tous les cours
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  )
}
