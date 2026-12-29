/** Shared course navigation rules for the course page and the lesson side panel. */

export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

export const coursePath = (programId) => `/learn/programs/${programId}`;

/**
 * G-06: the module quiz is being updated: a lesson changed, and its questions wait for the admin's approval. Learners who
 * passed it before keep their pass. (quizReady comes from the server.)
 */
export const quizUpdating = (m) => Boolean(m.hasQuiz && m.quizReady === false);

/**
 * What a module's main button does, from the program view's module state:
 *   locked                      → nothing (the earlier module is not finished)
 *   every lesson read, quiz due → the module quiz (or a lesson again, while the quiz is being updated)
 *   otherwise                   → the first unread lesson (or the first lesson when all are read)
 */
export function moduleAction(m) {
  if (!m.unlocked) return { kind: 'locked', label: 'Locked' };
  const allRead = m.lessonsTotal > 0 && m.lessonsDone === m.lessonsTotal;
  if (allRead && m.hasQuiz && !m.quizPassed && !quizUpdating(m)) {
    return { kind: 'quiz', label: 'Take the quiz', to: `/learn/modules/${m.id}/quiz` };
  }
  const lesson = m.lessons.find((l) => !l.completed) || m.lessons[0];
  if (!lesson) return { kind: 'empty', label: 'No lessons yet' };
  const label = allRead ? 'Review' : m.lessonsDone > 0 ? 'Continue' : 'Learn';
  return { kind: 'learn', label, to: `/learn/lessons/${lesson.id}` };
}

/** P12 (29 Dec 2026): the score that passes a module quiz in this course, from the server. */
export const quizPassMark = (view) => view?.quizPassMark ?? 80;
