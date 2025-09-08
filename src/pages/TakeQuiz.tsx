import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'

interface QuizRow { id: string; title: string; description: string | null; passing_score: number | null; lesson_id: string }
interface QuestionRow { id: string; question: string; options: any; correct_answer: number; order_index: number; points: number | null }

export default function TakeQuiz() {
  const { id } = useParams()
  const { profile, user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [quiz, setQuiz] = useState<QuizRow | null>(null)
  const [qs, setQs] = useState<QuestionRow[]>([])
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const load = async () => {
      if (!id) return
      setLoading(true)
      const { data: q, error } = await supabase.from('quizzes').select('*').eq('id', id).single()
      if (error) {
        toast({ title: 'Erreur', description: error.message, variant: 'destructive' })
        setLoading(false)
        return
      }
      setQuiz(q as any)
      // Vérifier que la leçon du quiz est complétée par l'utilisateur courant
      try {
        if (profile?.id && (q as any)?.lesson_id) {
          const { data: prog, error: pErr } = await supabase
            .from('lesson_progress')
            .select('completed')
            .eq('student_id', profile.id)
            .eq('lesson_id', (q as any).lesson_id)
            .maybeSingle()
          const completed = !!prog?.completed
          if (!completed) {
            toast({ title: 'Accès refusé', description: 'Vous devez terminer la leçon avant de passer le quiz.', variant: 'destructive' })
            setLoading(false)
            navigate(-1)
            return
          }
        }
      } catch {}
      const { data: questions } = await supabase
        .from('quiz_questions')
        .select('*')
        .eq('quiz_id', id)
        .order('order_index', { ascending: true })
      setQs((questions || []) as any)
      setLoading(false)
    }
    load()
  }, [id, toast, navigate, profile?.id])

  const totalPoints = useMemo(() => qs.reduce((sum, q) => sum + (q.points ?? 1), 0), [qs])

  const submit = async () => {
    if (!user) return navigate('/auth')
    if (!profile?.id || !quiz) return
    setSubmitting(true)
    try {
      let score = 0
      for (const q of qs) {
        const chosen = answers[q.id]
        if (chosen === q.correct_answer) {
          score += (q.points ?? 1)
        }
      }
      const payload = {
        quiz_id: quiz.id,
        student_id: profile.id,
        score,
        total_points: totalPoints,
        answers,
        completed_at: new Date().toISOString(),
      }
      const { error } = await supabase.from('quiz_attempts').insert(payload)
      if (error) throw error
      const pct = totalPoints > 0 ? Math.round((score / totalPoints) * 100) : 0
      const pass = quiz.passing_score != null ? pct >= quiz.passing_score : true
      toast({ title: pass ? 'Réussi' : 'Echoué', description: `Score: ${score}/${totalPoints} (${pct}%)` })
      navigate(-1)
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return (
    <Layout>
      <div className="p-6 max-w-3xl mx-auto">Chargement...</div>
    </Layout>
  )
  if (!quiz) return (
    <Layout>
      <div className="p-6 max-w-3xl mx-auto">Quiz introuvable.</div>
    </Layout>
  )

  return (
    <Layout>
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{quiz.title}</h1>
          <Button variant="outline" onClick={() => navigate(-1)}>Retour</Button>
        </div>
        {quiz.description && (
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm text-muted-foreground whitespace-pre-wrap">{quiz.description}</div>
            </CardContent>
          </Card>
        )}

        <div className="space-y-4">
          {qs.map((q, i) => (
            <Card key={q.id}>
              <CardHeader>
                <CardTitle>{i+1}. {q.question}</CardTitle>
              </CardHeader>
              <CardContent>
                <RadioGroup
                  value={answers[q.id] != null ? String(answers[q.id]) : undefined}
                  onValueChange={(v) => setAnswers(prev => ({ ...prev, [q.id]: Number(v) }))}
                >
                  {Array.from({ length: 4 }).map((_, oi) => (
                    <div key={oi} className="flex items-center space-x-2 py-1">
                      <RadioGroupItem id={`${q.id}-${oi}`} value={String(oi)} />
                      <Label htmlFor={`${q.id}-${oi}`}>{(Array.isArray(q.options) ? q.options[oi] : undefined) ?? `Option ${oi+1}`}</Label>
                    </div>
                  ))}
                </RadioGroup>
              </CardContent>
            </Card>
          ))}
          {qs.length===0 && <div className="text-sm text-muted-foreground">Aucune question pour ce quiz.</div>}
        </div>

        <div className="flex justify-end">
          <Button onClick={submit} disabled={submitting || qs.length===0}>{submitting ? 'Envoi...' : 'Soumettre'}</Button>
        </div>
      </div>
    </Layout>
  )
}
