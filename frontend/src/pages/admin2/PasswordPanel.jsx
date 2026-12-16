import { useState } from 'react';
import { Modal } from 'antd';
import { Button } from '../../tq/ui.jsx';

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
  return (
    <Modal
      title={issued?.title}
      open={!!issued}
      onCancel={onDone}
      footer={
        <Button kind="primary" onClick={onDone}>
          Done
        </Button>
      }
    >
      {issued && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p className="tq-p">{issued.text}</p>
          <div className="tq-box" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, background: '#F9F7FE' }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="tq-eyebrow">One-time password · shown only once</span>
              <span className="tq-mono" style={{ fontSize: 20, fontWeight: 600, letterSpacing: '0.04em' }}>
                {issued.password}
              </span>
            </span>
            <Button size="sm" icon="copy" onClick={copy}>
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <p className="tq-small">They choose their own password when they first sign in.</p>
        </div>
      )}
    </Modal>
  );
}
