/**
 * The rules of a module quiz that several services need. No database and no other service here: the learner's
 * progress and the quiz service both use them, and the quiz service already uses the learner's progress.
 */

/** Questions in one quiz. A module needs this many approved questions before its quiz can be taken. */
export const QUIZ_SIZE = 5;
export const QUIZ_PASS_MARK = 80;

/**
 * The quiz pass mark of a program (F-15): `settings.pass_mark` when it is 60, 80 or 100 (quiz size 5, so
 * other values would behave like the next step up), otherwise QUIZ_PASS_MARK. Programs that never set it stay at 80.
 */
export function programPassMark(settings) {
  const n = Number(settings?.pass_mark);
  return [60, 80, 100].includes(n) ? n : QUIZ_PASS_MARK;
}
