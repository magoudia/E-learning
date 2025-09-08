-- Enforce: a lesson must be completed before attempting its quiz
set search_path = public;

-- Supprimer l'ancienne politique d'insert si elle existe
DROP POLICY IF EXISTS "Students can create quiz attempts" ON public.quiz_attempts;

-- Nouvelle politique: autoriser l'insert seulement si la leçon du quiz est terminée par l'étudiant
CREATE POLICY quiz_attempts_insert_completed
ON public.quiz_attempts
FOR INSERT
WITH CHECK (
  student_id = public.get_current_user_profile()
  AND EXISTS (
    SELECT 1
    FROM public.quizzes q
    JOIN public.lesson_progress lp
      ON lp.lesson_id = q.lesson_id
     AND lp.student_id = public.get_current_user_profile()
    WHERE q.id = quiz_id
      AND lp.completed = true
  )
);
