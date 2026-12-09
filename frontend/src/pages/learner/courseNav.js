/** Shared course navigation rules for the course page and the lesson side panel. */

export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

export const coursePath = (programId) => `/learn/programs/${programId}`;

/**
 * What a module's main button does, from the program view's module state:
 *   locked                      → nothing (the earlier module is not finished)
 *   every lesson read, quiz due → the module quiz
 *   otherwise                   → the first unread lesson (or the first lesson when all are read)
 */
export function moduleAction(m) {
  if (!m.unlocked) return { kind: 'locked', label: 'Locked' };
  const allRead = m.lessonsTotal > 0 && m.lessonsDone === m.lessonsTotal;
  if (allRead && m.hasQuiz && !m.quizPassed) {
    return { kind: 'quiz', label: 'Take the quiz', to: `/learn/modules/${m.id}/quiz` };
  }
  const lesson = m.lessons.find((l) => !l.completed) || m.lessons[0];
  if (!lesson) return { kind: 'empty', label: 'No lessons yet' };
  const label = m.complete ? 'Review' : m.lessonsDone > 0 ? 'Continue' : 'Learn';
  return { kind: 'learn', label, to: `/learn/lessons/${lesson.id}` };
}
