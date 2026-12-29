import { useState } from 'react';
import Dialog from '../../tq/Dialog.jsx';
import { Button } from '../../tq/ui.jsx';

/** A one-time password. It is shown only once, so a click outside does not close it. */
export default function PasswordPanel({ issued, onDone }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(issued.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  if (!issued) return null;
  return (
    <Dialog title={issued.title} onClose={onDone} cancel={null} action="Done" onAction={onDone} sticky>
      <p className="tq-p">{issued.text}</p>
      <div className="tq-box tq-password">
        <span className="tq-li-text">
          <span className="tq-eyebrow">One-time password · shown only once</span>
          <span className="tq-mono">{issued.password}</span>
        </span>
        <Button size="sm" icon="copy" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p className="tq-small">They choose their own password when they first sign in.</p>
    </Dialog>
  );
}
