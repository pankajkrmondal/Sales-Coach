import { useState } from 'react';
import { Alert, App, Button, Form, Input, Modal } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage } from '../services/api.js';

const lockIcon = <LockOutlined style={{ color: 'var(--mw-faint)' }} />;

/**
 * Change password from the user menu, in a popup. The forced first-login flow
 * (must_change_password) still uses the full ChangePasswordPage.
 */
export default function ChangePasswordModal({ open, onClose }) {
  const { changePassword } = useAuth();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function close() {
    if (submitting) return;
    setError(null);
    form.resetFields();
    onClose();
  }

  async function onFinish({ currentPassword, newPassword }) {
    setError(null);
    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      message.success('Password changed');
      form.resetFields();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Change password"
      open={open}
      onCancel={close}
      maskClosable={!submitting}
      width={440}
      footer={[
        <Button key="cancel" onClick={close} disabled={submitting}>Cancel</Button>,
        <Button key="save" type="primary" loading={submitting} onClick={() => form.submit()}>
          Change password
        </Button>,
      ]}
    >
      {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />}
      <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false} style={{ marginTop: 12 }}>
        <Form.Item
          name="currentPassword"
          label="Current password"
          rules={[{ required: true, message: 'Enter your current password' }]}
        >
          <Input.Password prefix={lockIcon} placeholder="Current password" autoComplete="current-password" autoFocus />
        </Form.Item>
        <Form.Item
          name="newPassword"
          label="New password"
          rules={[
            { required: true, message: 'Enter a new password' },
            { min: 8, message: 'Use at least 8 characters' },
            { pattern: /(?=.*[A-Za-z])(?=.*\d)/, message: 'Use letters and at least one number' },
          ]}
        >
          <Input.Password prefix={lockIcon} placeholder="Min 8 characters, letters and a number" autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirm"
          label="Confirm new password"
          dependencies={['newPassword']}
          rules={[
            { required: true, message: 'Enter the new password again' },
            ({ getFieldValue }) => ({
              validator: (_, v) => (!v || v === getFieldValue('newPassword') ? Promise.resolve() : Promise.reject(new Error('The two passwords differ'))),
            }),
          ]}
        >
          <Input.Password prefix={lockIcon} placeholder="Re-enter new password" autoComplete="new-password" onPressEnter={() => form.submit()} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
