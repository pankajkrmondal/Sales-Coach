import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../services/api.js';
import Markdown from '../../../components/Markdown.jsx';
import { Avatar, Band, Bar, Button, Loading, Pill, PressCard, TextLink } from '../../../tq/ui.jsx';
import Dialog, { Confirm } from '../../../tq/Dialog.jsx';
import Icon from '../../../tq/icons.jsx';
import ModuleEditor from './course/ModuleEditor.jsx';
import LessonEditor from './course/LessonEditor.jsx';
import QuestionEditor from './course/QuestionEditor.jsx';
import ObjectionEditor from './course/ObjectionEditor.jsx';
import BuyerEditor from './course/BuyerEditor.jsx';
import Recheck from './course/Recheck.jsx';
import AskForChanges from './course/AskForChanges.jsx';
import useLessonJob from './course/useLessonJob.js';
import { canApproveQuestions, readTime } from './course/shared.js';
import useEditing from './course/useEditing.js';
import ReviewCustomers, { canApproveCustomer } from './ReviewCustomers.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import { APPROVE_OBJECTIONS, approveBuyersText, buyersPoll, isOpen } from './course/queries.js';
import BuildBuyers from './buyers/BuildBuyers.jsx';
import FreshVersion, { replacesText } from './buyers/FreshVersion.jsx';

const STATUS = {
  published: ['good', 'Approved'],
  review: ['warn', 'Needs your review'],
  writing: ['new', 'Being written'],
  draft: ['new', 'Not written yet'],
};

const apiMessage = (err, fallback) => err?.response?.data?.message || err?.message || fallback;
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function moduleStatusKey(m) {
  if (!m) return 'draft';
  if (m.status === 'published') return 'published';
  if (m.status === 'outline_approved') return m.lessons?.length ? 'review' : 'writing';
  return 'draft';
}

/** The two tracks of the course plan, as in the prototype's plan part. */
const PLAN_TRACKS = [
  ['Product knowledge', (m) => m.kind !== 'skills'],
  ['Sales', (m) => m.kind === 'skills'],
];

/** An Edit link that opens one of the course editors inline (F-19 step 3d). */
function EditLink({ label, onClick, children = 'Edit' }) {
  return (
    <TextLink onClick={onClick} aria-label={label}>
      {children}
    </TextLink>
  );
}

/** openPart: the part another screen links to (?part=objections | buyers, G-06). */
export default function ReviewView({ product, refetch, goTo, openPart }) {
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const productId = product?.id;
  const [moduleN, setModuleN] = useState(null);
  // G-06: null until the lists are here, then the first part that waits (firstPart below)
  const [part, setPart] = useState(['objections', 'modules', 'buyers'].includes(openPart) ? openPart : null);
  const [asking, setAsking] = useState(null); // D7: module | objections | buyers, the question before approving; 6F: changes
  const [showQuestions, setShowQuestions] = useState(false);
  const [preview, setPreview] = useState(null);
  // F-19 step 3d: the Course view's editors open inline here. { type: module | lesson | question | objection | buyer, id, from? }
  const { editing, setDirty, guard, open, close, stopEditing, saved } = useEditing();
  const readOnly = !product?.canEdit || !!product?.busy;
  const isEditing = (type, id) => editing?.type === type && editing.id === id;

  // Fetch course program data (modules, lessons)
  const { data: programData, isPending: courseLoading } = useQuery({
    queryKey: ['course', productId],
    queryFn: async () => {
      const res = await api.get(`/admin/products/${productId}/course`);
      return res.data.program;
    },
    enabled: !!productId,
  });

  // Fetch objections
  const { data: objectionsData, isPending: objectionsLoading } = useQuery({
    queryKey: ['objections', productId],
    queryFn: async () => {
      const res = await api.get(`/admin/products/${productId}/objections`);
      return res.data || { objections: [] };
    },
    enabled: !!productId,
  });

  // Fetch buyers (personas)
  const { data: buyersData, isPending: buyersLoading } = useQuery({
    queryKey: ['buyers', productId],
    queryFn: async () => {
      const res = await api.get(`/admin/products/${productId}/personas`);
      return res.data || { personas: [] };
    },
    enabled: !!productId,
    refetchInterval: buyersPoll, // G-03: follow Build the AI buyers while it runs
  });

  // F-21: the customer profiles (segments). The same key as /admin/classic ContentReview.jsx, with the same data.
  const { data: customersData, isPending: customersLoading } = useQuery({
    queryKey: ['segments', productId],
    queryFn: async () => {
      const res = await api.get(`/admin/products/${productId}/segments`);
      return res.data?.segments || [];
    },
    enabled: !!productId,
  });

  const modules = programData?.modules || [];
  // P8: learners never see the Sales modules, so these are no part of what has to be approved
  const needed = modules.filter((m) => m.kind !== 'skills');
  const toReview = needed.filter((m) => moduleStatusKey(m) === 'review');
  const selected = moduleN ? modules.find((m) => m.id === moduleN) : toReview[0] || modules[0];

  // Fetch questions for the selected module
  const { data: questionsData } = useQuery({
    queryKey: ['questions', selected?.id],
    queryFn: async () => {
      const res = await api.get(`/admin/modules/${selected.id}/questions`);
      return res.data || { questions: [] };
    },
    enabled: !!selected?.id,
  });

  /** Every inline editor reports here, as in the Course view. keepOpen: the editor stays open (to approve next). */
  const onSaved = async (_saved, text, { keepOpen } = {}) => {
    saved(keepOpen);
    message.success(text, readTime(text));
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['course', productId] }),
      queryClient.invalidateQueries({ queryKey: ['questions', selected?.id] }),
      queryClient.invalidateQueries({ queryKey: ['objections', productId] }),
      queryClient.invalidateQueries({ queryKey: ['segments', productId] }),
      queryClient.invalidateQueries({ queryKey: ['buyers', productId] }),
      queryClient.invalidateQueries({ queryKey: ['tracks', product?.program_id] }),
      refetch?.(),
    ]);
  };
  // 6F: "Ask for changes". While the AI writes, the module cannot be edited or approved here.
  const [changesError, setChangesError] = useState(null); // { moduleId, text }
  const [rewriting, followChanges] = useLessonJob(selected?.id, {
    onDone: (job) => {
      const failures = job.result?.failures || [];
      if (failures.length) {
        setChangesError({ moduleId: selected.id, text: `Not written again: ${failures.map((f) => `${f.title} (${f.error})`).join('; ')}. Their old text stays.` });
      }
      const n = job.result?.written ?? 0;
      if (n) message.success(`The AI wrote ${count(n, 'lesson')} again. Read them, then approve the module.`);
      queryClient.invalidateQueries({ queryKey: ['course', productId] });
      queryClient.invalidateQueries({ queryKey: ['questions', selected.id] });
      refetch?.();
    },
    onFailed: (why) => setChangesError({ moduleId: selected.id, text: `The AI did not finish the changes. ${why || 'Try again.'}` }),
  });
  /** Another module or part: an open editor closes, asking first if it has changes. */
  const switchTo = (then) =>
    guard(() => {
      stopEditing();
      then();
    });

  // Mutation for removing a question
  const removeQuestionMutation = useMutation({
    mutationFn: async ({ questionId }) => {
      await api.post(`/admin/questions/${questionId}/status`, { status: 'retired' });
    },
    onSuccess: () => {
      message.success('Question removed.');
      queryClient.invalidateQueries({ queryKey: ['questions', selected?.id] });
      refetch?.();
    },
    onError: (err) => message.error(apiMessage(err, 'Could not remove the question.')),
  });

  /** Approved customers are the choices of "Add a buyer" too (persona.controller.js listPersonas options). */
  const refreshCustomers = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['segments', productId] }),
      queryClient.invalidateQueries({ queryKey: ['buyers', productId] }),
    ]);

  // The part's one button: the objections, and since F-21 the customers waiting, as its name says.
  // Customers one at a time, in order; a refusal stops there and the list shows what was approved.
  const approveObjectionsMutation = useMutation({
    mutationFn: async ({ objectionIds, customerIds }) => {
      if (objectionIds.length) await api.post('/admin/objections/review', { ids: objectionIds, decision: 'approved' });
      for (const id of customerIds) await api.post(`/admin/segments/${id}/approve`);
    },
    onSuccess: (_, { objectionIds }) => message.success(objectionIds.length ? 'Customers and objections approved.' : 'Customers approved.'),
    // An error is shown in the question (Confirm)
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['objections', productId] });
      refreshCustomers();
      refetch?.();
    },
  });

  // F-21: one customer profile
  const approveCustomerMutation = useMutation({
    mutationFn: async (customer) => {
      await api.post(`/admin/segments/${customer.id}/approve`);
    },
    onSuccess: (_, customer) => message.success(`${customer.name} approved.`),
    onError: (err) => message.error(apiMessage(err, 'Could not approve the customer.')),
    onSettled: () => refreshCustomers(),
  });

  // Mutation for approving buyers
  const approveBuyersMutation = useMutation({
    mutationFn: async (ids) => {
      await Promise.all(ids.map((id) => api.post(`/admin/personas/${id}/status`, { status: 'approved' })));
    },
    onSuccess: () => {
      message.success('AI buyers approved.');
    },
    // Also after an error, which the question shows: some of them may be approved
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['buyers', productId] });
      refetch?.();
    },
  });

  const live = isOpen(product);
  // G-02: learners take Sales learning; they never see the modules of the Sales track
  const skillsNote = selected?.kind === 'skills' ? 'Learners do not see it: they take Sales learning instead. The course can go live without it.' : '';

  // Mutation for approving a module
  const approveModuleMutation = useMutation({
    mutationFn: async ({ moduleId }) => {
      await api.post(`/admin/modules/${moduleId}/approve`);
    },
    onSuccess: (_, { moduleId }) => {
      message.success(`Module approved. ${skillsNote || (live ? 'Learners can see it now.' : 'Learners see it when the course is live.')}`);
      queryClient.invalidateQueries({ queryKey: ['course', productId] });
      queryClient.invalidateQueries({ queryKey: ['questions', moduleId] });
      refetch?.();
    },
    // Nothing was approved: the question shows which lesson or quiz rule blocked it
  });

  if (product?.step === 'build') {
    return (
      <Band>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <p>The review opens when the build has finished. We email you when it is ready.</p>
          {goTo && (
            <Button size="sm" w6 onClick={() => goTo('build')}>
              See the build
            </Button>
          )}
        </div>
      </Band>
    );
  }

  const objections = objectionsData?.objections || [];
  const pendingObjections = objections.filter((o) => o.status === 'draft');
  // A rejected objection is decided: it stays in the list with its pill, but nothing counts it (G-06)
  const usedObjections = objections.filter((o) => o.status !== 'rejected');
  const objectionsApproved = objections.length > 0 && pendingObjections.length === 0;

  const buyers = (buyersData?.personas || []).filter((b) => b.status !== 'auto' && b.status !== 'retired');
  const pendingBuyers = buyers.filter((b) => b.status !== 'approved');
  const buyersApproved = buyers.length > 0 && pendingBuyers.length === 0;
  // G-03: the Super Admin builds the buyers here (BuildBuyers.jsx), as Add a buyer (F-21 decision 2)
  const canBuildBuyers = user?.role === 'super_admin' && !readOnly;
  const buyersPill = buyersApproved ? ['good', 'Approved'] : buyers.length ? ['info', 'Ready to approve'] : ['new', 'Not built yet'];
  /** A fresh version arrives as a draft and opens in the buyer editor, to check and approve. */
  const onFreshBuilt = async (persona, costUsd) => {
    const cost = Number(costUsd);
    const used = Number.isFinite(cost) && cost > 0 ? ` It used $${cost.toFixed(2)} of AI credit.` : '';
    await onSaved(persona, `${persona.name} is built as a draft.${used} Check the buyer, then approve them.`, { keepOpen: true });
    open({ type: 'buyer', id: persona.id });
  };

  // F-21: customers do not count in the part's "done" rule: a product may have none, or one the AI has not written.
  // Only an editor approves them: an assigned company's admin reads the owner's content.
  const customers = customersData || [];
  const customersToApprove = product?.canEdit ? customers.filter(canApproveCustomer) : [];
  const waitingNote = customersToApprove.length ? ` · ${count(customersToApprove.length, 'customer')} to approve` : '';
  const approveAllNote = `Approves ${[
    pendingObjections.length && count(pendingObjections.length, 'objection'),
    customersToApprove.length && count(customersToApprove.length, 'customer'),
  ]
    .filter(Boolean)
    .join(' and ')}.`;

  // The first part with something to do. Kept once shown: approving does not jump to another part by itself.
  const listsLoading = objectionsLoading || buyersLoading || customersLoading;
  const firstPart =
    pendingObjections.length || customersToApprove.length ? 'objections' : pendingBuyers.length || (!buyers.length && !live) ? 'buyers' : 'modules';
  if (!part && !courseLoading && (toReview.length || !listsLoading)) setPart(toReview.length ? 'modules' : firstPart);
  const currentPart = part;

  const approvedCount = needed.filter((m) => moduleStatusKey(m) === 'published').length;
  const allQuestions = (questionsData?.questions || []).filter((q) => q.status !== 'retired');
  // A question opened with Fix stays in "Needs a look" while its editor is open, even once saved (then "checked")
  const fixingId = editing?.type === 'question' && editing.from === 'fix' ? editing.id : null;
  const flaggedQuestions = allQuestions.filter((q) => q.status === 'flagged' || q.id === fixingId);
  const passedQuestions = allQuestions.filter((q) => (q.status === 'checked' || q.status === 'verified') && q.id !== fixingId);
  const canApprove = selected ? canApproveQuestions(selected, programData) : false;
  const questionEditor = (q) => (
    <QuestionEditor
      question={q}
      module={selected}
      lessonTitle={selected.lessons?.find((l) => l.id === q.lesson_id)?.title}
      canApprove={canApprove}
      savedText="Saved. It is approved with the module."
      onSaved={onSaved}
      onCancel={close}
      onDirty={setDirty}
    />
  );
  const passed = passedQuestions.length;
  // G-06: in a live module only approved questions are in the quiz; after a lesson changed, some wait again
  const toApprove = passedQuestions.filter((q) => q.status === 'checked').length;
  const toCheck = allQuestions.filter((q) => q.status === 'unverified').length;
  const nextModule = toReview.find((m) => m.id !== selected?.id);
  const selectedKey = moduleStatusKey(selected);
  const [tone, label] = STATUS[selectedKey] || ['info', 'Unknown'];

  // Every approval asks first; the question closes when it is done
  const canEdit = !!product?.canEdit;
  const done = () => setAsking(null);
  const approve = async () => {
    await approveModuleMutation.mutateAsync({ moduleId: selected.id });
    done();
    if (nextModule) setModuleN(nextModule.id);
  };
  const approveObjections = () =>
    approveObjectionsMutation
      .mutateAsync({ objectionIds: pendingObjections.map((o) => o.id), customerIds: customersToApprove.map((c) => c.id) })
      .then(done);
  const approveBuyers = () => approveBuyersMutation.mutateAsync(pendingBuyers.map((b) => b.id)).then(done);
  const companyNames = (product?.companies || []).map((c) => c.name).join(', ');
  const whoSeesModule = skillsNote
    ? skillsNote
    : live
      ? `Learners${companyNames ? ` at ${companyNames}` : ''} who have this course see it straight away.`
      : 'Nobody sees it yet. Learners see it when the course is live.';
  const objectionsAsk = [
    pendingObjections.length && count(pendingObjections.length, 'objection'),
    customersToApprove.length && count(customersToApprove.length, 'customer'),
  ]
    .filter(Boolean)
    .join(' and ');

  const handleRemoveQuestion = (question) => {
    modal.confirm({
      title: 'Remove this question?',
      content: `"${question.stem}" leaves the quiz for good. The module keeps its other questions.`,
      okText: 'Remove',
      cancelText: 'Keep it',
      onOk: () => {
        removeQuestionMutation.mutate({ questionId: question.id });
      },
    });
  };

  const checklist = [
    { key: 'plan', title: '1. Course plan', pill: ['good', 'Approved'], note: `${modules.length} modules` },
    {
      key: 'objections',
      title: '2. Customers and objections',
      pill: objectionsApproved ? ['good', 'Approved'] : ['warn', 'Needs your review'],
      note: `${count(usedObjections.length, 'objection')} with answers${waitingNote}`,
    },
    {
      key: 'modules',
      title: '3. Lessons and quizzes',
      pill: toReview.length ? ['warn', 'Needs your review'] : ['good', 'Approved'],
      note: `${approvedCount} of ${needed.length} modules approved`,
    },
    {
      key: 'buyers',
      title: '4. AI buyers',
      // RETIRED (G-03, 19 Dec 2026): pill: buyersApproved ? ['good', 'Approved'] : ['info', 'Ready to approve'],
      // RETIRED (G-03, 19 Dec 2026): note: `${buyers.length} buyers · try each in a test call`,
      pill: buyersPill,
      note: buyers.length ? `${buyers.length} buyers · try each in a test call` : 'Not built yet',
    },
  ];

  const reviewDone = needed.length > 0 && approvedCount === needed.length && objectionsApproved && buyersApproved;
  const partsDone = [true, objectionsApproved, toReview.length === 0 && needed.length > 0, buyersApproved].filter(Boolean).length;
  const isLive = product?.step === 'live';

  return (
    <>
      {readOnly && (
        <Band>
          {product?.busy
            ? 'The AI is working on this course. You can read it now and change it when the AI has finished.'
            : 'You can read the review. Only the company that owns the product, or a Super Admin, can change or approve it.'}
        </Band>
      )}
      {reviewDone && !isLive && (
        <Band>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <p>
              <strong>All 4 parts are approved.</strong> Set the rules and choose who learns it, then go live.
            </p>
            {goTo && (
              <Button kind="primary" size="sm" arrow onClick={() => goTo('golive')}>
                Go to Go live
              </Button>
            )}
          </div>
        </Band>
      )}

      <div className="tq-wrap">
        <section className="tq-card" style={{ flex: '3 1 520px', gap: 20 }} aria-live="polite">
          {!currentPart && <Loading>Loading the review</Loading>}
          {currentPart === 'modules' && selected && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <p className="tq-crumb">
                    Module {modules.indexOf(selected) + 1} of {modules.length} · {selected.kind === 'skills' ? 'Sales' : 'Product knowledge'} track
                  </p>
                  <select
                    id="rv-module"
                    aria-label="Module to review"
                    className="tq-select sm"
                    value={selected.id || ''}
                    onChange={(e) => {
                      const next = e.target.value;
                      switchTo(() => setModuleN(next));
                    }}
                  >
                    {modules.map((m) => {
                      const key = moduleStatusKey(m);
                      return (
                        <option key={m.id} value={m.id} disabled={key === 'draft' || key === 'writing'}>
                          {modules.indexOf(m) + 1}. {m.title} · {STATUS[key]?.[1] || 'Unknown'}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="tq-titlerow">
                  <h2 className="tq-h2 lg">{selected.title}</h2>
                  <Pill tone={tone}>{label}</Pill>
                  {!readOnly && !rewriting && !isEditing('module', selected.id) && (
                    <EditLink label={`Edit module ${selected.title}`} onClick={() => open({ type: 'module', id: selected.id })}>
                      Edit module
                    </EditLink>
                  )}
                </div>
                <p className="tq-sub">
                  {selected.lessons?.length || 0} lessons · {allQuestions.length} quiz questions ·{' '}
                  {toCheck ? `${toCheck} of them ${toCheck === 1 ? 'waits' : 'wait'} for a check` : 'every question checked against its lesson'}
                </p>
              </div>

              {isEditing('module', selected.id) && <ModuleEditor module={selected} onSaved={onSaved} onCancel={close} onDirty={setDirty} />}

              {flaggedQuestions.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <h3 className="tq-h3 w6">Needs a look first ({flaggedQuestions.length})</h3>
                  {flaggedQuestions.map((f) => (
                    <div key={f.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div className="tq-issue">
                        <div style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <span style={{ fontSize: 'var(--tq-t-text)', fontWeight: 600 }}>{f.stem}</span>
                          <span style={{ fontSize: 'var(--tq-t-help)', lineHeight: 1.5 }} className="tq-warn-text">
                            {f.status === 'flagged' ? f.check_notes || 'Flagged by automatic check' : 'Saved. It passed your check.'}
                          </span>
                        </div>
                        {!isEditing('question', f.id) && (
                          <div style={{ display: 'flex', gap: 8 }}>
                            {!readOnly && (
                              <Button onClick={() => open({ type: 'question', id: f.id, from: 'fix' })} aria-label={`Fix question: ${f.stem}`} style={{ padding: '0 14px' }}>
                                Fix
                              </Button>
                            )}
                            {!readOnly && (
                              <Button onClick={() => handleRemoveQuestion(f)} style={{ padding: '0 14px' }}>
                                Remove
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                      {isEditing('question', f.id) && questionEditor(f)}
                    </div>
                  ))}
                </div>
              )}

              {!readOnly && canApprove && (
                <Recheck
                  module={selected}
                  questions={allQuestions}
                  onChecked={() => {
                    queryClient.invalidateQueries({ queryKey: ['course', productId] });
                    return queryClient.invalidateQueries({ queryKey: ['questions', selected.id] });
                  }}
                />
              )}

              <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 'var(--tq-t-text)' }}>
                    <Icon name="check" size={18} stroke="var(--tq-good)" width={2} />
                    <span>
                      <span style={{ fontWeight: 600 }}>{count(passed, 'question')} passed the check</span>
                      <span className="tq-muted">
                        {selectedKey === 'review'
                          ? ` and ${passed === 1 ? 'is' : 'are'} approved with the module`
                          : toApprove
                            ? ` · ${passed - toApprove} in the quiz, ${toApprove} to approve`
                            : ` and ${passed === 1 ? 'is' : 'are'} in the quiz`}
                      </span>
                      {selectedKey === 'published' && toApprove > 0 && !readOnly && goTo && (
                        <>
                          {' '}
                          <TextLink onClick={() => guard(() => goTo('course', { quiz: selected.id }))}>Approve in Edit course</TextLink>
                        </>
                      )}
                    </span>
                  </span>
                  <TextLink
                    w5
                    onClick={() =>
                      showQuestions && editing?.type === 'question' && editing.id !== fixingId
                        ? switchTo(() => setShowQuestions(false))
                        : setShowQuestions((v) => !v)
                    }
                    aria-expanded={showQuestions}
                  >
                    {showQuestions ? 'Hide the questions' : 'Show the questions'}
                  </TextLink>
                </div>
                {showQuestions && (
                  <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 'var(--tq-t-text)', lineHeight: 1.5 }}>
                    {passedQuestions.slice(0, 5).map((q) => (
                      <li key={q.id}>
                        {q.stem} <span className="tq-muted">Answer: {q.correct_option_text}</span>
                        {!readOnly && !isEditing('question', q.id) && (
                          <>
                            {' '}
                            <EditLink label={`Edit question: ${q.stem}`} onClick={() => open({ type: 'question', id: q.id })} />
                          </>
                        )}
                        {isEditing('question', q.id) && <div style={{ marginTop: 8 }}>{questionEditor(q)}</div>}
                      </li>
                    ))}
                    {passed > 5 && (
                      <li className="tq-muted" style={{ listStyle: 'none', marginLeft: -20 }}>
                        Showing 5 of {passed}.
                        {goTo && (
                          <>
                            {' '}
                            <TextLink onClick={() => guard(() => goTo('course', { quiz: selected.id }))}>See every question in Edit course</TextLink>
                          </>
                        )}
                      </li>
                    )}
                  </ol>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <h3 className="tq-h3 w6" style={{ marginBottom: 4 }}>
                  Lessons ({selected.lessons?.length || 0})
                </h3>
                <div>
                  {selected.lessons?.map((lesson, i) => (
                    <div key={lesson.id || i} className="tq-rowline" style={{ flexWrap: 'wrap' }}>
                      <span>
                        {i + 1}. {lesson.title}
                      </span>
                      <span style={{ display: 'flex', gap: 16 }}>
                        <TextLink onClick={() => setPreview({ moduleId: selected.id, lessonIndex: i, lesson })}>
                          Preview as a learner
                        </TextLink>
                        {!readOnly && !rewriting && !isEditing('lesson', lesson.id) && (
                          <EditLink label={`Edit lesson ${lesson.title}`} onClick={() => open({ type: 'lesson', id: lesson.id })} />
                        )}
                      </span>
                      {isEditing('lesson', lesson.id) && (
                        <div style={{ flexBasis: '100%', minWidth: 0 }}>
                          <LessonEditor lesson={lesson} module={selected} onSaved={onSaved} onCancel={close} onDirty={setDirty} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {rewriting && (
                <Band>
                  <p role="status">The AI is writing the lessons again. You can leave this page. Approve the module when it has finished.</p>
                </Band>
              )}
              {changesError?.moduleId === selected.id && (
                <Band tone="warn" icon="warn">
                  <p role="alert">{changesError.text}</p>
                </Band>
              )}
              {selectedKey === 'review' && canEdit && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <Button kind="primary" onClick={() => setAsking('module')} disabled={approveModuleMutation.isPending || rewriting}>
                      Approve module {modules.indexOf(selected) + 1}
                      {live && !skillsNote && ' and make it live'}
                    </Button>
                    {!readOnly && (
                      <Button onClick={() => switchTo(() => setAsking('changes'))} disabled={rewriting}>
                        Ask for changes
                      </Button>
                    )}
                  </div>
                  <p className="tq-help">
                    Approves the {count(selected.lessons?.length || 0, 'lesson')} and {count(passed, 'question')} together.
                    {flaggedQuestions.length > 0 &&
                      ` The ${flaggedQuestions.length} question${flaggedQuestions.length === 1 ? '' : 's'} that need a look stay out of the quiz until fixed.`}
                    {nextModule && ` Next: Module ${modules.indexOf(nextModule) + 1}, ${nextModule.title}.`}
                  </p>
                </div>
              )}
              {selectedKey === 'published' && (
                <p className="tq-help">
                  {live && !skillsNote
                    ? 'This module is live to learners. Changes to it come back as proposed updates.'
                    : `This module is approved. ${skillsNote || 'Learners see it when the course is live.'}`}
                </p>
              )}
            </>
          )}

          {currentPart === 'objections' && (
            <>
              <div className="tq-titlerow">
                <h2 className="tq-h2 lg">Customers and objections</h2>
                <Pill tone={objectionsApproved ? 'good' : 'warn'}>
                  {objectionsApproved ? 'Approved' : 'Needs your review'}
                </Pill>
              </div>
              <p className="tq-sub">
                {customers.length > 0 && `${count(customers.length, 'customer profile')} and `}
                {count(usedObjections.length, 'common objection')}, each with a suggested answer, drafted from the website and documents.
              </p>
              {customers.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <h3 className="tq-h3 w6">Customers ({customers.length})</h3>
                  <p className="tq-help">
                    Approved customers are what AI buyers are written from, and each approved role is a card on the learners&apos; Practise page.
                  </p>
                  <ReviewCustomers
                    customers={customers}
                    canApprove={!!product?.canEdit}
                    onApprove={(c) => approveCustomerMutation.mutate(c)}
                    approvingId={approveCustomerMutation.isPending ? approveCustomerMutation.variables?.id : null}
                    busy={approveCustomerMutation.isPending || approveObjectionsMutation.isPending}
                    edit={{
                      readOnly,
                      isEditing: (id) => isEditing('customer', id),
                      open: (id) => open({ type: 'customer', id }),
                      close,
                      setDirty,
                      onSaved,
                      refresh: (text) => {
                        message.success(text, readTime(text));
                        refreshCustomers();
                      },
                    }}
                  />
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {customers.length > 0 && <h3 className="tq-h3 w6">Objections ({usedObjections.length})</h3>}
                <div>
                  {objections.map((obj) => (
                    <div key={obj.id} className="tq-rowline" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 2 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                        <span style={{ fontWeight: 600 }}>
                          {obj.objection}
                          {obj.status === 'rejected' && <Pill sm style={{ marginLeft: 8 }}>Rejected</Pill>}
                        </span>
                        {!readOnly && !isEditing('objection', obj.id) && (
                          <EditLink label={`Edit objection: ${obj.objection}`} onClick={() => open({ type: 'objection', id: obj.id })} />
                        )}
                      </div>
                      <span className="tq-li-detail" style={{ color: 'var(--tq-body)' }}>
                        {obj.response}
                      </span>
                      {isEditing('objection', obj.id) && (
                        <div style={{ marginTop: 8 }}>
                          <ObjectionEditor item={obj} onSaved={onSaved} onCancel={close} onDirty={setDirty} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              {canEdit && (pendingObjections.length > 0 || customersToApprove.length > 0) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div>
                    <Button
                      kind="primary"
                      onClick={() => setAsking('objections')}
                      disabled={approveObjectionsMutation.isPending || approveCustomerMutation.isPending}
                    >
                      {pendingObjections.length ? 'Approve customers and objections' : 'Approve the customers'}
                    </Button>
                  </div>
                  <p className="tq-help">{approveAllNote}</p>
                </div>
              )}
            </>
          )}

          {currentPart === 'buyers' && (
            <>
              <div className="tq-titlerow">
                <h2 className="tq-h2 lg">AI buyers</h2>
                {/* RETIRED (G-03, 19 Dec 2026): tone and text were Approved or Ready to approve; now also Not built yet */}
                <Pill tone={buyersPill[0]}>{buyersPill[1]}</Pill>
              </div>
              <p className="tq-sub">Built from the approved objections. Learners practise with them, and one is the certification buyer.</p>
              <ul className="tq-list">
                {buyers.map((b) => (
                  <li key={b.id} className="tq-li" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
                      <span className="tq-who" style={{ alignItems: 'flex-start' }}>
                        <Avatar name={b.name || '?'} />
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <span style={{ fontSize: 'var(--tq-t-small)', fontWeight: 600 }}>
                            {b.name}{b.role ? `, ${b.role}` : ''}
                          </span>
                          <span className="tq-li-detail">{b.card?.bio || b.card?.summary || (b.is_certification ? 'Certification buyer' : 'Practice buyer')}</span>
                          {replacesText(b) && <span className="tq-li-detail">{replacesText(b)}</span>}
                        </span>
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 'none' }}>
                        {!readOnly && !isEditing('buyer', b.id) && <EditLink label={`Edit buyer ${b.name}`} onClick={() => open({ type: 'buyer', id: b.id })} />}
                        <Pill tone={b.status === 'approved' ? 'good' : 'info'} sm>
                          {b.status === 'approved' ? 'Approved' : 'Draft'}
                        </Pill>
                      </span>
                    </div>
                    {!isEditing('buyer', b.id) && (
                      <FreshVersion productId={productId} persona={b} personas={buyers} options={buyersData?.options} canBuild={canBuildBuyers} onBuilt={onFreshBuilt} />
                    )}
                    {isEditing('buyer', b.id) && <BuyerEditor persona={b} onSaved={onSaved} onCancel={close} onDirty={setDirty} live={live} />}
                  </li>
                ))}
              </ul>
              <BuildBuyers productId={productId} data={buyersData} canBuild={canBuildBuyers} />
              {canEdit && pendingBuyers.length > 0 && (
                <div>
                  <Button kind="primary" onClick={() => setAsking('buyers')} disabled={approveBuyersMutation.isPending}>
                    Approve the AI buyers
                  </Button>
                </div>
              )}
            </>
          )}

          {currentPart === 'plan' && (
            <>
              <div className="tq-titlerow">
                <h2 className="tq-h2 lg">Course plan</h2>
                <Pill tone="good">Approved</Pill>
              </div>
              {PLAN_TRACKS.map(([name, inTrack]) => {
                const mods = modules.filter(inTrack);
                if (!mods.length) return null;
                return (
                  <div key={name} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span className="tq-eyebrow">{name} track</span>
                    <div>
                      {mods.map((m) => {
                        const key = moduleStatusKey(m);
                        return (
                          <div key={m.id} className="tq-rowline">
                            <span>
                              {modules.indexOf(m) + 1}. {m.title}
                            </span>
                            <Pill tone={STATUS[key]?.[0] || 'info'} sm>
                              {STATUS[key]?.[1] || 'Unknown'}
                            </Pill>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </section>

        <aside className="tq-card p24" style={{ flex: '1 1 300px' }} aria-labelledby="chk-h">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 id="chk-h" className="tq-h2 md">
              Review checklist
            </h2>
            <Bar percent={(partsDone / 4) * 100} label="Review parts done" />
            <p className="tq-small">{partsDone} of 4 parts done</p>
          </div>
          <ul className="tq-list" style={{ gap: 4 }}>
            {checklist.map((c) => (
              <li key={c.key}>
                <PressCard
                  className="tq-check-item"
                  aria-current={currentPart === c.key ? 'true' : undefined}
                  onClick={() => (c.key === currentPart ? undefined : switchTo(() => setPart(c.key)))}
                >
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <span className="tq-check-title">{c.title}</span>
                    <Pill tone={c.pill[0]} sm>
                      {c.pill[1]}
                    </Pill>
                  </span>
                  <span className="tq-li-detail">{c.note}</span>
                </PressCard>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {asking === 'module' && selected && (
        <Confirm
          title={`Approve module ${modules.indexOf(selected) + 1}, ${selected.title}?`}
          action="Approve module"
          cancel="Not yet"
          onClose={done}
          onAction={approve}
          affected={whoSeesModule}
          kept={
            flaggedQuestions.length > 0 &&
            `${count(flaggedQuestions.length, 'question')} that ${flaggedQuestions.length === 1 ? 'needs' : 'need'} a look ${flaggedQuestions.length === 1 ? 'stays' : 'stay'} out of the quiz.`
          }
        />
      )}
      {asking === 'changes' && selected && (
        <AskForChanges
          module={selected}
          number={modules.indexOf(selected) + 1}
          onClose={done}
          onAsked={(jobId) => {
            setChangesError(null);
            followChanges(jobId);
            done();
          }}
        />
      )}
      {asking === 'objections' && (
        <Confirm
          title={`Approve ${objectionsAsk}?`}
          action="Approve"
          cancel="Not yet"
          onClose={done}
          onAction={approveObjections}
          affected={
            pendingObjections.length
              ? APPROVE_OBJECTIONS.affected
              : 'AI buyers built from now on are written from these customers. Learners see an approved role once it has a practice buyer.'
          }
          kept={APPROVE_OBJECTIONS.kept}
        >
          {pendingObjections.length > 0 && customersToApprove.length > 0 && (
            <p className="tq-p">The customers are what buyers are written from. Learners see an approved role once it has a practice buyer.</p>
          )}
        </Confirm>
      )}
      {asking === 'buyers' && (
        <Confirm
          title={`Approve ${count(pendingBuyers.length, 'buyer')}?`}
          action="Approve"
          cancel="Not yet"
          onClose={done}
          onAction={approveBuyers}
          affected={approveBuyersText(pendingBuyers, live)}
        />
      )}

      <Dialog title="Preview as a learner" open={!!preview} onClose={() => setPreview(null)} width={820}>
        {preview && (
          <div className="tq-panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="tq-crumb">Preview as a learner · Lesson {preview.lessonIndex + 1}: {preview.lesson?.title}</p>
            <Markdown>{preview.lesson?.content_md || '_No lesson content yet._'}</Markdown>
            {preview.lesson?.key_points?.length > 0 && (
              <div>
                <p className="tq-eyebrow">Key points</p>
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  {preview.lesson.key_points.map((pt, idx) => (
                    <li key={idx}>{pt}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </>
  );
}
