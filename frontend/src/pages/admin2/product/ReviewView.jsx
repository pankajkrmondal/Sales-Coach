import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Modal } from 'antd';
import api from '../../../services/api.js';
import Markdown from '../../../components/Markdown.jsx';
import { Avatar, Band, Bar, Button, Pill, TextLink } from '../../../tq/ui.jsx';
import Icon from '../../../tq/icons.jsx';
import ModuleEditor from './course/ModuleEditor.jsx';
import LessonEditor from './course/LessonEditor.jsx';
import QuestionEditor from './course/QuestionEditor.jsx';
import ObjectionEditor from './course/ObjectionEditor.jsx';
import BuyerEditor from './course/BuyerEditor.jsx';
import { canApproveQuestions } from './course/shared.js';
import useEditing from './course/useEditing.js';
import ReviewCustomers, { canApproveCustomer } from './ReviewCustomers.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import { buyersPoll } from './course/queries.js';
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

export default function ReviewView({ product, refetch, goTo }) {
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const productId = product?.id;
  const [moduleN, setModuleN] = useState(null);
  const [part, setPart] = useState('modules');
  const [showQuestions, setShowQuestions] = useState(false);
  const [preview, setPreview] = useState(null);
  // F-19 step 3d: the Course view's editors open inline here. { type: module | lesson | question | objection | buyer, id, from? }
  const { editing, setDirty, guard, open, close, stopEditing, saved } = useEditing();
  const readOnly = !product?.canEdit || !!product?.busy;
  const isEditing = (type, id) => editing?.type === type && editing.id === id;

  // Fetch course program data (modules, lessons)
  const { data: programData } = useQuery({
    queryKey: ['course', productId],
    queryFn: async () => {
      const res = await api.get(`/admin/products/${productId}/course`);
      return res.data.program;
    },
    enabled: !!productId,
  });

  // Fetch objections
  const { data: objectionsData } = useQuery({
    queryKey: ['objections', productId],
    queryFn: async () => {
      const res = await api.get(`/admin/products/${productId}/objections`);
      return res.data || { objections: [] };
    },
    enabled: !!productId,
  });

  // Fetch buyers (personas)
  const { data: buyersData } = useQuery({
    queryKey: ['buyers', productId],
    queryFn: async () => {
      const res = await api.get(`/admin/products/${productId}/personas`);
      return res.data || { personas: [] };
    },
    enabled: !!productId,
    refetchInterval: buyersPoll, // G-03: follow Build the AI buyers while it runs
  });

  // F-21: the customer profiles (segments). The same key as /admin/classic ContentReview.jsx, with the same data.
  const { data: customersData } = useQuery({
    queryKey: ['segments', productId],
    queryFn: async () => {
      const res = await api.get(`/admin/products/${productId}/segments`);
      return res.data?.segments || [];
    },
    enabled: !!productId,
  });

  const modules = programData?.modules || [];
  const toReview = modules.filter((m) => moduleStatusKey(m) === 'review');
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
    message.success(text);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['course', productId] }),
      queryClient.invalidateQueries({ queryKey: ['questions', selected?.id] }),
      queryClient.invalidateQueries({ queryKey: ['objections', productId] }),
      queryClient.invalidateQueries({ queryKey: ['buyers', productId] }),
      queryClient.invalidateQueries({ queryKey: ['tracks', product?.program_id] }),
      refetch?.(),
    ]);
  };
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
    onError: (err) => message.error(apiMessage(err, 'Could not approve customers and objections.')),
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
      queryClient.invalidateQueries({ queryKey: ['buyers', productId] });
      refetch?.();
    },
    onError: (err) => message.error(apiMessage(err, 'Could not approve AI buyers.')),
  });

  // Mutation for approving a module
  const approveModuleMutation = useMutation({
    mutationFn: async ({ moduleId }) => {
      await api.post(`/admin/modules/${moduleId}/approve`);
    },
    onSuccess: (_, { moduleId }) => {
      message.success('Module approved. Learners can see it now.');
      queryClient.invalidateQueries({ queryKey: ['course', productId] });
      queryClient.invalidateQueries({ queryKey: ['questions', moduleId] });
      refetch?.();
    },
    // Nothing was approved: show which lesson or quiz rule blocked it
    onError: (err) => message.error(apiMessage(err, 'The module could not be approved.')),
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
  const pendingObjections = objections.filter((o) => o.status !== 'approved');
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

  const firstPart = toReview.length ? 'modules' : !objectionsApproved ? 'objections' : !buyersApproved ? 'buyers' : 'modules';
  const currentPart = part || firstPart;

  const approvedCount = modules.filter((m) => moduleStatusKey(m) === 'published').length;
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
  const nextModule = toReview.find((m) => m.id !== selected?.id);
  const selectedKey = moduleStatusKey(selected);
  const [tone, label] = STATUS[selectedKey] || ['info', 'Unknown'];

  const approve = () => {
    approveModuleMutation.mutate({ moduleId: selected.id }, { onSuccess: () => nextModule && setModuleN(nextModule.id) });
  };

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
      note: `${objections.length} objections with answers${waitingNote}`,
    },
    {
      key: 'modules',
      title: '3. Lessons and quizzes',
      pill: toReview.length ? ['warn', 'Needs your review'] : ['good', 'Approved'],
      note: `${approvedCount} of ${modules.length} modules approved`,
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

  const reviewDone = modules.length > 0 && approvedCount === modules.length && objectionsApproved && buyersApproved;
  const partsDone = [true, objectionsApproved, toReview.length === 0 && modules.length > 0, buyersApproved].filter(Boolean).length;
  const isLive = product?.step === 'live';

  return (
    <>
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
                  {!readOnly && !isEditing('module', selected.id) && (
                    <EditLink label={`Edit module ${selected.title}`} onClick={() => open({ type: 'module', id: selected.id })}>
                      Edit module
                    </EditLink>
                  )}
                </div>
                <p className="tq-sub">
                  {selected.lessons?.length || 0} lessons · {allQuestions.length} quiz questions · every question checked against its lesson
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
                          <span style={{ fontSize: 14, fontWeight: 600 }}>{f.stem}</span>
                          <span style={{ fontSize: 13, lineHeight: 1.5 }} className="tq-warn-text">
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
                            <Button onClick={() => handleRemoveQuestion(f)} style={{ padding: '0 14px' }}>
                              Remove
                            </Button>
                          </div>
                        )}
                      </div>
                      {isEditing('question', f.id) && questionEditor(f)}
                    </div>
                  ))}
                </div>
              )}

              <div className="tq-box" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                    <Icon name="check" size={18} stroke="#0F7A3D" width={2} />
                    <span>
                      <span style={{ fontWeight: 600 }}>{passed} questions passed the check</span>
                      <span className="tq-muted">
                        {selectedKey === 'review' ? ' and are approved with the module' : ' and are in the quiz'}
                      </span>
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
                  <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, lineHeight: 1.5 }}>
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
                            <TextLink onClick={() => guard(() => goTo('course'))}>See every question in Edit course</TextLink>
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
                        {!readOnly && !isEditing('lesson', lesson.id) && (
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

              {selectedKey === 'review' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <Button kind="primary" onClick={approve} disabled={approveModuleMutation.isPending}>
                      Approve module {modules.indexOf(selected) + 1}
                      {isLive && ' and make it live'}
                    </Button>
                  </div>
                  <p className="tq-help">
                    Approves the {selected.lessons?.length || 0} lessons and {passed} questions together.
                    {flaggedQuestions.length > 0 &&
                      ` The ${flaggedQuestions.length} question${flaggedQuestions.length === 1 ? '' : 's'} that need a look stay out of the quiz until fixed.`}
                    {nextModule && ` Next: Module ${modules.indexOf(nextModule) + 1}, ${nextModule.title}.`}
                  </p>
                </div>
              )}
              {selectedKey === 'published' && (
                <p className="tq-help">This module is live to learners. Changes to it come back as proposed updates.</p>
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
                {objections.length} common objections, each with a suggested answer, drafted from the website and documents.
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
                  />
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {customers.length > 0 && <h3 className="tq-h3 w6">Objections ({objections.length})</h3>}
                <div>
                  {objections.map((obj) => (
                    <div key={obj.id} className="tq-rowline" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 2 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                        <span style={{ fontWeight: 600 }}>{obj.objection}</span>
                        {!readOnly && !isEditing('objection', obj.id) && (
                          <EditLink label={`Edit objection: ${obj.objection}`} onClick={() => open({ type: 'objection', id: obj.id })} />
                        )}
                      </div>
                      <span className="tq-li-detail" style={{ color: '#222222' }}>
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
              {(pendingObjections.length > 0 || customersToApprove.length > 0) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div>
                    <Button
                      kind="primary"
                      onClick={() =>
                        approveObjectionsMutation.mutate({
                          objectionIds: pendingObjections.map((o) => o.id),
                          customerIds: customersToApprove.map((c) => c.id),
                        })
                      }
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
                          <span style={{ fontSize: 15, fontWeight: 600 }}>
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
                    {isEditing('buyer', b.id) && <BuyerEditor persona={b} onSaved={onSaved} onCancel={close} onDirty={setDirty} />}
                  </li>
                ))}
              </ul>
              <BuildBuyers productId={productId} data={buyersData} canBuild={canBuildBuyers} />
              {!buyersApproved && pendingBuyers.length > 0 && (
                <div>
                  <Button kind="primary" onClick={() => approveBuyersMutation.mutate(pendingBuyers.map((b) => b.id))} disabled={approveBuyersMutation.isPending}>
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
                <button
                  type="button"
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
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <Modal
        title="Preview as a learner"
        open={!!preview}
        onCancel={() => setPreview(null)}
        width={820}
        footer={null}
        destroyOnHidden
      >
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
      </Modal>
    </>
  );
}
