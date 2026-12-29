import { useMutation } from '@tanstack/react-query';
import { App } from 'antd';
import api from '../../../../services/api.js';
import { Band, Button } from '../../../../tq/ui.jsx';
import { apiMessage, plural, readTime } from './shared.js';

/**
 * Quiz questions that wait for a check against their lesson: one line per lesson, with the button that starts it
 * (F-19 step 3b; G-06: also before go live, and in Review). A changed lesson starts this check by itself, so this
 * shows only when that did not finish.
 */
export default function Recheck({ module, questions, onChecked, disabled }) {
  const { message, modal } = App.useApp();
  const recheck = useMutation({
    mutationFn: async (lessonId) => (await api.post(`/admin/lessons/${lessonId}/questions/recheck`)).data,
    onSuccess: (data) => {
      message.success(`${data.checked} ready to approve, ${data.flagged} need${data.flagged === 1 ? 's' : ''} a look.`);
      return onChecked();
    },
    onError: (err) => {
      const text = apiMessage(err, 'The questions were not re-checked.');
      message.error(text, readTime(text));
    },
  });

  // The server's rule: the approved lesson of a live module, or a written one before that
  const canCheck = (lesson) => (module.status === 'published' ? lesson.status === 'approved' : Boolean(lesson.content_md?.trim()));
  const waiting = (module.lessons || [])
    .map((lesson) => ({ lesson, n: questions.filter((q) => q.lesson_id === lesson.id && q.status === 'unverified').length }))
    .filter((w) => w.n > 0 && canCheck(w.lesson));

  const confirm = (lesson, n) =>
    modal.confirm({
      title: `Re-check ${plural(n, 'question')} of "${lesson.title}"?`,
      content: 'The AI checks each one against the lesson’s text. This uses a little AI credit (about $0.001).',
      okText: 'Re-check',
      cancelText: 'Not now',
      onOk: () => recheck.mutateAsync(lesson.id).catch(() => {}),
    });

  return waiting.map(({ lesson, n }) => (
    <Band key={lesson.id} tone="warn" icon="warn">
      <p>
        {plural(n, 'question')} of "{lesson.title}" {n === 1 ? 'waits' : 'wait'} for a check against the lesson’s text. {n === 1 ? 'It stays' : 'They stay'} out of the quiz until then.
      </p>
      <div>
        <Button size="sm" onClick={() => confirm(lesson, n)} disabled={disabled || recheck.isPending}>
          {recheck.isPending && recheck.variables === lesson.id ? 'Re-checking…' : 'Re-check against the lesson'}
        </Button>
      </div>
    </Band>
  ));
}
