import { useEffect, useId, useRef, useState } from 'react';
import { App, Modal } from 'antd';
import { errorMessage } from '../services/api.js';
import { Band, Button } from './ui.jsx';

/** The one question before typed text is lost. Also used by the course editors (useEditing.js). */
export function askToLeave(modal, onLeave) {
  modal.confirm({
    title: 'Leave without saving?',
    content: 'Your changes are not saved yet.',
    okText: 'Leave without saving',
    cancelText: 'Keep editing',
    onOk: onLeave,
  });
}

/**
 * The one dialog of the admin (G-06, package 2A): title, content, and the standard buttons below.
 *
 *   action, onAction   the main button. When onAction returns a promise, the button is busy until it ends, a second
 *                      click does nothing, and an error is shown in the dialog, which stays open. Enter works too.
 *                      Without an action there is only "Close".
 *   cancel             the text of the white button; null leaves it out
 *   danger             the main button is red: only for what cannot be undone, or for taking something away
 *   dirty              something was typed: closing asks "Leave without saving?" first
 *   busy               when the caller runs the request itself (useMutation)
 *   sticky             a click outside does not close it (for a password that is shown once)
 *   extra              one more white button, between the two
 */
export default function Dialog({ title, open = true, onClose, action, onAction, cancel = action ? 'Cancel' : 'Close', danger, disabled, dirty = false, busy = false, sticky, extra, width, children }) {
  const { modal } = App.useApp();
  const formId = useId();
  const running = useRef(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(null);
  const wait = busy || working;

  useEffect(() => {
    if (!open || !dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [open, dirty]);

  const close = () => {
    if (wait) return;
    const leave = () => {
      setError(null);
      onClose();
    };
    if (dirty) askToLeave(modal, leave);
    else leave();
  };

  const submit = async (e) => {
    e.preventDefault();
    e.stopPropagation(); // the page behind may be a form too
    if (!action || disabled || busy || running.current) return;
    setError(null);
    const request = onAction();
    if (!request?.then) return;
    running.current = true;
    setWorking(true);
    try {
      await request;
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      running.current = false;
      setWorking(false);
    }
  };

  return (
    <Modal
      title={title}
      open={open}
      onCancel={close}
      closable={!wait}
      maskClosable={!wait && !sticky}
      keyboard={!wait}
      width={width}
      destroyOnHidden
      footer={
        <div className="tq-dialog-foot">
          {cancel && (
            <Button onClick={close} disabled={wait}>
              {cancel}
            </Button>
          )}
          {extra}
          {action && (
            <Button kind={danger ? 'danger' : 'primary'} type="submit" form={formId} disabled={disabled} loading={wait}>
              {action}
            </Button>
          )}
        </div>
      }
    >
      <form id={formId} className="tq-panel" onSubmit={submit} noValidate>
        {error && (
          <Band tone="warn" icon="warn">
            <p role="alert">{error}</p>
          </Band>
        )}
        {children}
      </form>
    </Modal>
  );
}

/**
 * A question before something happens (D8). affected: who is affected and what changes for them. kept: what stays.
 * The button says what it does ("Take it away"), never "OK".
 */
export function Confirm({ affected, kept, children, ...rest }) {
  return (
    <Dialog {...rest}>
      <p className="tq-p">{affected}</p>
      {kept && <p className="tq-p">{kept}</p>}
      {children}
    </Dialog>
  );
}
