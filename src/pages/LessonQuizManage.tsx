import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'

interface QuizRow { id: string; lesson_id: string; title: string; description: string | null; passing_score: number | null }
interface QuestionRow { id: string; quiz_id: string; question: string; options: any; correct_answer: number; order_index: number; points: number | null }

export default function LessonQuizManage() {
  const { id: lessonId } = useParams()
  const { profile } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [quiz, setQuiz] = useState<QuizRow | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [passing, setPassing] = useState<number | ''>('')
  const [qs, setQs] = useState<QuestionRow[]>([])

  const isStaff = profile?.role === 'admin' || profile?.role === 'instructor'

  useEffect(() => {
    const load = async () => {
      if (!lessonId) return
      setLoading(true)
      const { data: q } = await supabase.from('quizzes').select('*').eq('lesson_id', lessonId).maybeSingle()
      if (q) {
        setQuiz(q as any)
        setTitle((q as any).title)
        setDescription(((q as any).description) ?? '')
        setPassing(((q as any).passing_score) ?? '')
        const { data: questions } = await supabase
          .from('quiz_questions')
          .select('*')
          .eq('quiz_id', (q as any).id)
          .order('order_index', { ascending: true })
        setQs((questions || []) as any)
      }
      setLoading(false)
    }
    load()
  }, [lessonId])

  const createQuiz = async () => {
    if (!lessonId) return
    if (!title.trim()) return toast({ title: 'Titre requis', variant: 'destructive' })
    const { data, error } = await supabase.from('quizzes').insert({
      lesson_id: lessonId,
      title: title.trim(),
      description: description.trim() || null,
      passing_score: typeof passing === 'number' ? passing : null,
    }).select('*').single()
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setQuiz(data as any)
    toast({ title: 'Quiz créé' })
  }

  const updateMeta = async () => {
    if (!quiz) return
    const { error } = await supabase.from('quizzes').update({
      title: title.trim(),
      description: description.trim() || null,
      passing_score: typeof passing === 'number' ? passing : null,
    }).eq('id', quiz.id)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    toast({ title: 'Quiz mis à jour' })
  }

  const addQuestion = async () => {
    if (!quiz) return
    const qtext = prompt('Intitulé de la question ?')
    if (!qtext) return
    const options = ["Option 1", "Option 2", "Option 3", "Option 4"]
    const nextIndex = qs.length
    const { data, error } = await supabase.from('quiz_questions').insert({
      quiz_id: quiz.id,
      question: qtext,
      options,
      correct_answer: 0,
      order_index: nextIndex,
      points: 1,
    }).select('*').single()
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setQs(prev => [...prev, data as any])
  }

  const renameQuestion = async (qid: string) => {
    const qtext = prompt('Nouveau libellé ?')
    if (!qtext) return
    const { error } = await supabase.from('quiz_questions').update({ question: qtext }).eq('id', qid)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setQs(prev => prev.map(x => x.id === qid ? { ...x, question: qtext } as any : x))
  }

  const deleteQuestion = async (qid: string) => {
    if (!confirm('Supprimer cette question ?')) return
    const { error } = await supabase.from('quiz_questions').delete().eq('id', qid)
    if (error) return toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
    setQs(prev => prev.filter(x => x.id !== qid).map((x, i) => ({ ...x, order_index: i })))
    // reindex in DB
    const updates = qs.filter(x => x.id !== qid).map((x, i) => ({ id: x.id, order_index: i }))
    if (updates.length) await supabase.from('quiz_questions').upsert(updates)
  }

  const moveQuestion = async (qid: string, dir: 'up'|'down') => {
    const idx = qs.findIndex(x => x.id === qid)
    if (idx < 0) return
    if (dir === 'up' && idx === 0) return
    if (dir === 'down' && idx === qs.length - 1) return
    const newArr = [...qs]
    const swapWith = dir === 'up' ? idx - 1 : idx + 1
    const a = newArr[idx]
    const b = newArr[swapWith]
    newArr[idx] = { ...b, order_index: idx }
    newArr[swapWith] = { ...a, order_index: swapWith }
    setQs(newArr)
    await supabase.from('quiz_questions').upsert([
      { id: a.id, order_index: swapWith },
      { id: b.id, order_index: idx },
    ])
  }

  const updateOption = async (qid: string, optIndex: number, value: string) => {
    const q = qs.find(x => x.id === qid)
    if (!q) return
    const options = Array.isArray(q.options) ? [...q.options] : []
    options[optIndex] = value
    await supabase.from('quiz_questions').update({ options }).eq('id', qid)
    setQs(prev => prev.map(x => x.id === qid ? { ...x, options } as any : x))
  }

  const updateCorrect = async (qid: string, correct: number) => {
    await supabase.from('quiz_questions').update({ correct_answer: correct }).eq('id', qid)
    setQs(prev => prev.map(x => x.id === qid ? { ...x, correct_answer: correct } as any : x))
  }

  const updatePoints = async (qid: string, points: number) => {
    await supabase.from('quiz_questions').update({ points }).eq('id', qid)
    setQs(prev => prev.map(x => x.id === qid ? { ...x, points } as any : x))
  }

  if (!isStaff) {
    return (
      <Layout>
        <div className="p-6 max-w-5xl mx-auto">Accès refusé.</div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Quiz de la leçon</h1>
          <Button variant="outline" onClick={() => navigate(-1)}>Retour</Button>
        </div>

        {!quiz ? (
          <Card>
            <CardHeader>
              <CardTitle>Créer un quiz</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label>Titre</Label>
                <Input value={title} onChange={(e)=>setTitle(e.target.value)} />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={description} onChange={(e)=>setDescription(e.target.value)} />
              </div>
              <div>
                <Label>Note de passage (%)</Label>
                <Input type="number" min={0} max={100} value={passing} onChange={(e)=>{
                  const v = e.target.value === '' ? '' : Number(e.target.value)
                  setPassing(v as any)
                }} />
              </div>
              <Button onClick={createQuiz} disabled={loading || !title.trim()}>Créer</Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Paramètres du quiz</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label>Titre</Label>
                  <Input value={title} onChange={(e)=>setTitle(e.target.value)} />
                </div>
                <div>
                  <Label>Description</Label>
                  <Textarea value={description} onChange={(e)=>setDescription(e.target.value)} />
                </div>
                <div>
                  <Label>Note de passage (%)</Label>
                  <Input type="number" min={0} max={100} value={passing} onChange={(e)=>{
                    const v = e.target.value === '' ? '' : Number(e.target.value)
                    setPassing(v as any)
                  }} />
                </div>
                <Button onClick={updateMeta}>Enregistrer</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Questions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-end">
                  <Button onClick={addQuestion}>Ajouter une question</Button>
                </div>
                <div className="space-y-4">
                  {qs.map((q, i) => (
                    <div key={q.id} className="border rounded p-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="font-medium">{i+1}. {q.question}</div>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={()=>moveQuestion(q.id, 'up')} disabled={i===0}>Monter</Button>
                          <Button size="sm" variant="outline" onClick={()=>moveQuestion(q.id, 'down')} disabled={i===qs.length-1}>Descendre</Button>
                          <Button size="sm" variant="outline" onClick={()=>renameQuestion(q.id)}>Renommer</Button>
                          <Button size="sm" variant="destructive" onClick={()=>deleteQuestion(q.id)}>Supprimer</Button>
                        </div>
                      </div>
                      <div className="grid md:grid-cols-2 gap-3">
                        {Array.from({ length: 4 }).map((_, oi) => (
                          <div key={oi}>
                            <Label>Option {oi+1}</Label>
                            <Input value={(Array.isArray(q.options)? q.options[oi] : '') || ''}
                              onChange={(e)=>updateOption(q.id, oi, e.target.value)} />
                          </div>
                        ))}
                      </div>
                      <div className="grid md:grid-cols-2 gap-3">
                        <div>
                          <Label>Bonne réponse (index 1-4)</Label>
                          <Input type="number" min={1} max={4} value={(q.correct_answer ?? 0) + 1}
                            onChange={(e)=>updateCorrect(q.id, Math.max(0, Math.min(3, Number(e.target.value)-1)))} />
                        </div>
                        <div>
                          <Label>Points</Label>
                          <Input type="number" min={0} value={q.points ?? 1}
                            onChange={(e)=>updatePoints(q.id, Number(e.target.value))} />
                        </div>
                      </div>
                    </div>
                  ))}
                  {qs.length===0 && <div className="text-sm text-muted-foreground">Aucune question.</div>}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </Layout>
  )
}
