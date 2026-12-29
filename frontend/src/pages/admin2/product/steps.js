import dayjs from 'dayjs';
import { isWritten } from './sources.js';

/** The place on a product's page: { view, quiz?, part? }, as the server says where something waits (waiting.service.js). */
export const productLink = (id, at) => `/admin/products/${id}${at ? `?${new URLSearchParams(at)}` : ''}`;

/** The pill next to a product's name, by step. */
export const STEP_PILL = {
  add: ['mist', 'Not started'],
  build: ['info', 'Building'],
  review: ['warn', 'In review'],
  ready: ['info', 'Ready to go live'],
  live: ['good', 'Live'],
};

/** The steps of a product that is being added: the same bar as on its page, with Add as the current step. */
export const NEW_PRODUCT_STEPS = [
  { key: 'add', label: 'Add', state: 'current', note: 'Now', noteTone: 'now' },
  { key: 'build', label: 'Build', state: 'todo', note: 'Next, by the AI' },
  { key: 'review', label: 'Review', state: 'todo', note: 'Later' },
  { key: 'golive', label: 'Go live', state: 'todo', note: 'Later' },
];

function buildStep(p, modules) {
  if (p.step === 'add') return { state: 'current', note: 'Not started', noteTone: 'warn' };
  if (p.step !== 'build') return { state: 'done', note: 'Done' };
  if (p.problem) return { state: 'current', note: 'Stopped', noteTone: 'warn' };
  if (p.stage === 'plan_ready') return { state: 'current', note: 'Waiting for you', noteTone: 'warn' };
  const written = modules.filter(isWritten).length;
  const note = {
    reading: 'Reading your material',
    planning: 'Writing the course plan',
    writing: written < modules.length ? `Writing module ${written + 1} of ${modules.length}` : 'Writing the quizzes',
  }[p.stage];
  return { state: 'current', note, noteTone: 'now' };
}

/** The step tracker as in the prototype: 4 steps until the product is live, then "Keep up to date". */
export function stepsFor(p, modules) {
  const live = p.step === 'live';
  const building = p.step === 'add' || p.step === 'build';
  const review = building
    ? { state: 'todo', note: 'Next' }
    : p.step === 'review'
      ? { state: 'current', note: p.detail, noteTone: 'warn' }
      : { state: 'done', note: 'Done' };
  const golive =
    p.step === 'ready'
      ? { state: 'current', note: 'Now', noteTone: 'now' }
      : live
        ? { state: 'done', note: 'Done' }
        : { state: 'todo', note: building ? 'Later' : 'After the review' };
  const steps = [
    { key: 'add', label: 'Add', state: 'done', note: `Done, ${dayjs(p.created_at).format('D MMM')}` },
    { key: 'build', label: 'Build', ...buildStep(p, modules) },
    { key: 'review', label: 'Review', ...review },
    { key: 'golive', label: 'Go live', ...golive },
  ];
  if (live) {
    steps.push({ key: 'update', label: 'Keep up to date', state: 'current', icon: 'refresh', note: p.waiting === 'Nothing' ? 'Up to date' : p.waiting, noteTone: 'now' });
  }
  return steps;
}
