import { useState } from 'react';
import api from '../../../../services/api.js';
import Dialog from '../../../../tq/Dialog.jsx';
import { Field } from '../../../../tq/ui.jsx';
import { CheckList } from '../../peopleOptions.jsx';

/**
 * 6F, "Ask for changes" on a module in Review: a note, and the lessons that the AI writes again with it
 * (POST /admin/modules/:id/ask-for-changes). onAsked(jobId): the module waits until that job has ended.
 */
export default function AskForChanges({ module, number, onClose, onAsked }) {
  const written = (module.lessons || []).filter((l) => l.status !== 'planned');
  const [note, setNote] = useState('');
  const [lessonIds, setLessonIds] = useState(written.length === 1 ? [written[0].id] : []);
  const send = async () => {
    const { data } = await api.post(`/admin/modules/${module.id}/ask-for-changes`, { note: note.trim(), lessonIds });
    onAsked(data.jobId);
  };
  return (
    <Dialog
      title={`Ask for changes to module ${number}`}
      action="Send to the AI"
      onAction={send}
      onClose={onClose}
      disabled={note.trim().length < 3 || !lessonIds.length}
      dirty={!!note.trim()}
    >
      <Field label="What should change" htmlFor="ask-note" help="For example: shorter, and add an example for small teams.">
        <textarea id="ask-note" className="tq-textarea" rows={4} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
      </Field>
      <CheckList
        id="ask-lessons"
        legend="Lessons to write again"
        items={written.map((l) => ({ id: l.id, name: l.title }))}
        value={lessonIds}
        onChange={setLessonIds}
        empty="No lesson of this module has been written yet."
      />
      <p className="tq-p">
        The AI writes the ticked lessons again from the website and documents, with your note. Their old text is not kept, also not what you changed by hand.
        Their quiz questions are checked again. This uses AI credit.
      </p>
      <p className="tq-p">The other lessons stay as they are. You read the new texts here, then approve the module.</p>
    </Dialog>
  );
}
