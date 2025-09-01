import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'

interface CategoryOption {
  id: string
  name: string
}

interface InstructorOption {
  id: string // profiles.id
  user_id: string
  first_name: string | null
  last_name: string | null
  email: string
}

export default function CourseNew() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { toast } = useToast()

  const [loading, setLoading] = useState(false)
  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [instructors, setInstructors] = useState<InstructorOption[]>([])

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined)
  const [instructorId, setInstructorId] = useState<string | undefined>(undefined)
  const [thumbnailUrl, setThumbnailUrl] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)
  const [price, setPrice] = useState<number | ''>('')
  const [durationHours, setDurationHours] = useState<number | ''>('')
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner')
  const [isPublished, setIsPublished] = useState(false)

  const isAdmin = useMemo(() => profile?.role === 'admin', [profile])
  const isInstructor = useMemo(() => profile?.role === 'instructor', [profile])

  const handleImageUpload = async (file: File) => {
    try {
      setUploadingImage(true)

      if (!file.type.startsWith('image/')) {
        throw new Error("Le fichier doit être une image")
      }

      // Limit 5MB
      const sizeMB = file.size / (1024 * 1024)
      if (sizeMB > 5) {
        throw new Error("L'image dépasse 5 Mo")
      }

      const bucket = 'course-thumbnails'
      const ext = file.name.split('.').pop() || 'jpg'
      const unique = (window.crypto?.randomUUID?.() || `${Date.now()}`)
      const path = `thumbnails/${unique}.${ext}`

      const { error: uploadErr } = await supabase.storage.from(bucket).upload(path, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type,
      })
      if (uploadErr) throw uploadErr

      const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(path)
      if (!publicData?.publicUrl) throw new Error('Impossible de générer l\'URL publique')

      setThumbnailUrl(publicData.publicUrl)
      toast({ title: 'Image uploadée', description: 'L\'image a été téléversée avec succès.' })
    } catch (error: any) {
      toast({ title: 'Erreur upload', description: error.message ?? 'Échec du téléversement', variant: 'destructive' })
    } finally {
      setUploadingImage(false)
    }
  }

  useEffect(() => {
    const load = async () => {
      try {
        // Load categories
        const { data: cats, error: catErr } = await supabase
          .from('categories')
          .select('id, name')
          .order('name', { ascending: true })
        if (catErr) throw catErr
        setCategories(cats || [])

        // Load instructors for admin selection
        if (isAdmin) {
          const { data: instr, error: instrErr } = await supabase
            .from('profiles')
            .select('id, user_id, first_name, last_name, email, role')
            .eq('role', 'instructor')
            .order('first_name', { ascending: true })
          if (instrErr) throw instrErr
          setInstructors((instr || []) as InstructorOption[])
        }

        // Pre-fill instructor id when user is an instructor
        if (isInstructor && profile?.id) {
          setInstructorId(profile.id)
        }
      } catch (error: any) {
        toast({
          title: 'Erreur de chargement',
          description: error.message ?? 'Impossible de charger les données',
          variant: 'destructive',
        })
      }
    }

    load()
  }, [isAdmin, isInstructor, profile?.id, toast])

  const canSubmit = title.trim().length > 0 && (isInstructor ? !!instructorId : isAdmin ? !!instructorId : false)

  const submitHint = (() => {
    if (loading || uploadingImage) return ''
    const reasons: string[] = []
    if (!title.trim()) reasons.push('titre')
    if (isAdmin && !instructorId) reasons.push('instructeur')
    if (isInstructor && !instructorId) reasons.push('profil instructeur')
    if (reasons.length === 0) return ''
    return `Veuillez renseigner: ${reasons.join(', ')}`
  })()

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return

    try {
      setLoading(true)

      const payload: any = {
        title: title.trim(),
        description: description.trim() || null,
        instructor_id: instructorId!,
        category_id: categoryId || null,
        thumbnail_url: thumbnailUrl.trim() || null,
        price: typeof price === 'number' ? price : 0,
        is_published: !!isPublished,
        duration_hours: typeof durationHours === 'number' ? durationHours : 0,
        level,
      }

      const { error } = await supabase.from('courses').insert(payload)
      if (error) throw error

      toast({ title: 'Cours créé', description: 'Le cours a été créé avec succès.' })
      navigate('/dashboard')
    } catch (error: any) {
      toast({
        title: 'Erreur',
        description: error.message ?? "Impossible de créer le cours",
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout>
      <div className="p-8">
        <Card className="max-w-3xl mx-auto">
          <CardHeader>
            <CardTitle>Nouveau cours</CardTitle>
            <CardDescription>Renseignez les informations du cours. Les champs requis sont marqués.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="title">Titre *</Label>
                  <Input
                    id="title"
                    placeholder="Titre du cours"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    className={!title.trim() ? 'border-destructive' : ''}
                    aria-invalid={!title.trim()}
                  />
                  {!title.trim() && (
                    <p className="text-xs text-destructive">Le titre est requis.</p>
                  )}
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea id="description" placeholder="Décrivez le cours" value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>

                <div className="space-y-2">
                  <Label>Catégorie</Label>
                  <Select value={categoryId ?? ''} onValueChange={(v) => setCategoryId(v || undefined)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner une catégorie" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {isAdmin ? (
                  <div className="space-y-2">
                    <Label>Instructeur *</Label>
                    <Select value={instructorId ?? ''} onValueChange={(v) => setInstructorId(v || undefined)}>
                      <SelectTrigger className={!instructorId ? 'border-destructive' : ''} aria-invalid={!instructorId}>
                        <SelectValue placeholder="Choisir un instructeur" />
                      </SelectTrigger>
                      <SelectContent>
                        {instructors.map((i) => (
                          <SelectItem key={i.id} value={i.id}>
                            {(i.first_name || i.last_name) ? `${i.first_name ?? ''} ${i.last_name ?? ''}`.trim() : i.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {!instructorId && (
                      <p className="text-xs text-destructive">Sélectionnez un instructeur.</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label>Instructeur</Label>
                    <Input value={`${profile?.first_name ?? ''} ${profile?.last_name ?? ''}`.trim() || profile?.email || ''} readOnly />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="price">Prix (FCFA)</Label>
                  <Input
                    id="price"
                    type="number"
                    min={0}
                    step="0.01"
                    value={price}
                    onChange={(e) => {
                      const val = e.target.value
                      setPrice(val === '' ? '' : Number(val))
                    }}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="duration">Durée (heures)</Label>
                  <Input
                    id="duration"
                    type="number"
                    min={0}
                    step="1"
                    value={durationHours}
                    onChange={(e) => {
                      const val = e.target.value
                      setDurationHours(val === '' ? '' : Number(val))
                    }}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Niveau</Label>
                  <Select value={level} onValueChange={(v: any) => setLevel(v)}>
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

                <div className="space-y-2 md:col-span-2">
                  <Label>Image du cours</Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="thumb">URL</Label>
                      <Input id="thumb" placeholder="https://..." value={thumbnailUrl} onChange={(e) => setThumbnailUrl(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="thumbFile">Uploader une image</Label>
                      <Input
                        id="thumbFile"
                        type="file"
                        accept="image/*"
                        disabled={uploadingImage}
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) handleImageUpload(file)
                        }}
                      />
                    </div>
                  </div>
                  {thumbnailUrl ? (
                    <div className="mt-2">
                      <img src={thumbnailUrl} alt="Aperçu" className="h-32 rounded border" />
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center space-x-2 md:col-span-2">
                  <Checkbox id="published" checked={isPublished} onCheckedChange={(v) => setIsPublished(!!v)} />
                  <Label htmlFor="published">Publier immédiatement</Label>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2">
                <Button type="button" variant="outline" onClick={() => navigate(-1)} disabled={loading}>
                  Annuler
                </Button>
                <Button type="submit" disabled={!canSubmit || loading || uploadingImage}>
                  {loading ? 'Création...' : 'Créer le cours'}
                </Button>
                {(!canSubmit && !loading) && submitHint && (
                  <p className="text-xs text-muted-foreground">{submitHint}</p>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  )
}
