import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api.js';

/**
 * Sales learning (G-07: the second part of stage 1 of 3, Learning): content and the learner's saved progress from
 * GET /learn/programs/:id/sales. Steps are saved by the server (POST .../step, .../try,
 * .../quiz), which also checks the order below; the pages use useSales() and salesPath().
 *
 * Rules (as the prototype): topics open in order; a topic's steps open in order
 * (Learn it, See it, Quiz; G-07 took Try it out); passing the quiz finishes the topic; a failed quiz
 * starts the topic again from Learn it. Practise opens when every topic is done.
 */

export const STEPS = [
  { key: 'learn', label: 'Learn it' },
  { key: 'see', label: 'See it' },
  // G-07 (23 Dec 2026): RETIRED, Try it left the topic (hands-on practice is in Practise): { key: 'try', label: 'Try it' },
  { key: 'quiz', label: 'Quiz' },
];

export const salesPath = (programId, topicId, step) => {
  const base = `/learn/programs/${programId}/sales`;
  return topicId ? `${base}/topics/${topicId}/${step || 'learn'}` : base;
};

/** One topic's state: which steps are done and open, and the step to do next. */
function topicState(topic, p, open, admin) {
  const passed = !!p.quiz?.passed;
  // Once passed, a topic stays done; its steps stay open to read again
  const done = { learn: passed || !!p.learn, see: passed || !!p.see, try: passed || !!p.try, quiz: passed };
  const stepOpen = {
    learn: open,
    see: open && (admin || done.learn),
    try: open && (admin || done.see),
    // G-07: the quiz opens after See it. RETIRED: quiz: open && (admin || done.try),
    quiz: open && (admin || done.see),
  };
  return {
    id: topic.id,
    open,
    complete: passed,
    done,
    stepOpen,
    next: STEPS.find((s) => !done[s.key])?.key || null,
    stepsDone: STEPS.filter((s) => done[s.key]).length,
    quiz: p.quiz || null,
    tried: p.try || null,
  };
}

/** Derived state of Sales basics for one learner. */
export function salesState(data, progress, admin) {
  if (!data?.available) return null;
  let prevDone = true;
  const topics = data.basics.topics.map((t) => {
    const s = topicState(t, progress[t.id] || {}, admin || prevDone, admin);
    prevDone = prevDone && s.complete;
    return s;
  });
  const doneCount = topics.filter((t) => t.complete).length;
  const quizzes = data.basics.topics
    .map((t, i) => ({ topic: t, n: i + 1, quiz: topics[i].quiz }))
    .filter((x) => x.quiz?.last)
    .sort((a, b) => new Date(b.quiz.last) - new Date(a.quiz.last));
  return {
    topics,
    doneCount,
    total: topics.length,
    complete: topics.length > 0 && doneCount === topics.length,
    currentIdx: topics.findIndex((t) => t.open && !t.complete),
    lastQuiz: quizzes[0] || null,
  };
}

/** Product learning (stage 1): the product modules (the API leaves the Sales modules out). */
export function learningOf(view) {
  const modules = view?.modules || [];
  const done = modules.filter((m) => m.complete).length;
  return { modules, done, total: modules.length, complete: modules.length > 0 && done === modules.length };
}

/**
 * Everything the Sales learning pages, the Home page and the sidebar need.
 * `view` is the course (GET /learn/programs/:id), shared with the other pages' cache.
 */
export function useSales(programId) {
  const queryClient = useQueryClient();
  const { data: view, error: viewError, refetch: loadView, isFetching: viewFetching } = useQuery({
    queryKey: ['learn-program', programId],
    queryFn: () => api.get(`/learn/programs/${programId}`).then((r) => r.data),
    enabled: Boolean(programId),
  });
  const { data, isLoading, error: salesError, refetch: loadSales, isFetching: salesFetching } = useQuery({
    queryKey: ['learn-sales', programId],
    queryFn: () => api.get(`/learn/programs/${programId}/sales`).then((r) => r.data),
    enabled: Boolean(programId),
    staleTime: 5 * 60_000,
  });

  // 7A: a course that could not be loaded is an error too, not a spinner forever. Data from before stays on screen.
  const error = (view ? null : viewError) || (data ? null : salesError);
  const retry = useCallback(() => {
    if (!view) loadView();
    if (!data) loadSales();
  }, [view, data, loadView, loadSales]);

  const progress = useMemo(() => data?.progress || {}, [data]);

  /**
   * Puts one topic's progress, as the server returned it after a save, into the page data.
   * A passed or restarted topic changes the stage locks, so the course, Practise and
   * Certification data load again.
   */
  const setTopic = useCallback((topicId, saved) => {
    queryClient.setQueryData(['learn-sales', programId], (old) => (old ? { ...old, progress: { ...old.progress, [topicId]: saved } } : old));
    if (saved?.quiz) {
      queryClient.invalidateQueries({ queryKey: ['learn-program', programId] });
      queryClient.invalidateQueries({ queryKey: ['roleplay-hub', programId] });
      queryClient.invalidateQueries({ queryKey: ['readiness', programId] });
    }
  }, [queryClient, programId]);

  /** Learn it or See it read: saved by the server (once). */
  const markStep = useCallback(
    (topicId, step) => api.post(`/learn/programs/${programId}/sales/topics/${topicId}/step`, { step }).then((r) => setTopic(topicId, r.data.progress)),
    [programId, setTopic],
  );

  const admin = !!(view?.isAdmin || data?.isAdmin);
  const available = !!data?.available;
  const unlocked = admin;
  const state = useMemo(() => salesState(data, progress, unlocked), [data, progress, unlocked]);
  const learning = learningOf(view);

  return {
    view,
    data,
    isLoading: isLoading || !view,
    error,
    viewError: view ? null : viewError,
    retry,
    retrying: viewFetching || salesFetching,
    available,
    admin,
    markStep,
    setTopic,
    state,
    learning,
    // Sales training opens when Product learning is finished (admins preview it any time)
    open: unlocked || learning.complete,
    complete: !!state?.complete,
  };
}

/** "the Acme sales team", or "your sales team" when the course has no product name (G-02: every product has Sales training). */
export const salesTeam = (product) => (product ? `the ${product} sales team` : 'your sales team');

/**
 * G-07 (23 Dec 2026): "Stage 1 of 3" for Product learning or Sales learning (both parts of Learning),
 * "Stage 2 of 3" for Practise, "Stage 3 of 3" for Certification.
 * RETIRED: four stages with Sales training, three without:
 * const order = sales?.available ? ['learning', 'sales', 'practise', 'certification'] : ['learning', 'practise', 'certification'];
 */
// eslint-disable-next-line no-unused-vars
export function stageLabel(sales, key) {
  const order = ['learn', 'practise', 'certification'];
  const k = key === 'learning' || key === 'sales' ? 'learn' : key;
  return `Stage ${order.indexOf(k) + 1} of ${order.length}`;
}
