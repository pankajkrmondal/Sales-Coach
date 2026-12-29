import { useState } from 'react';
import { App, Modal } from 'antd';
import PasswordForm from './PasswordForm.jsx';

/**
 * Change password from the user menu, in a popup. The forced first-login flow
 * (must_change_password) still uses the full ChangePasswordPage.
 * themed: opened from the learner side, which follows the Light and Dark themes.
 */
export default function ChangePasswordModal({ open, onClose, themed }) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  const close = () => !busy && onClose();

  return (
    <Modal title="Change password" open={open} onCancel={close} maskClosable={!busy} width={440} footer={null} destroyOnClose wrapClassName={themed ? 'tq tq-themed' : 'tq'}>
      <PasswordForm
        submitLabel="Change password"
        onBusy={setBusy}
        onCancel={close}
        onSaved={() => {
          message.success('Password changed');
          onClose();
        }}
      />
    </Modal>
  );
}
