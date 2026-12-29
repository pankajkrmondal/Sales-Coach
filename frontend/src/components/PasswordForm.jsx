import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage } from '../services/api.js';
import { Band, Button, Field, PasswordInput } from '../tq/ui.jsx';
import useFields from '../tq/useFields.js';

/** Also used by ForgotPasswordPage. The server checks the same (policy.js, passwordProblem). */
export const NEW_PASSWORD_HELP = 'At least 8 characters, with letters and a number.';
export const NEW_PASSWORD_RULES = {
  newPassword: (v) =>
    (!v && 'Enter a new password') ||
    (v.length < 8 && 'Use at least 8 characters') ||
    (!/(?=.*[A-Za-z])(?=.*\d)/.test(v) && 'Use letters and at least one number'),
  confirm: (v, all) => (!v && 'Enter the new password again') || (v !== all.newPassword && 'The two passwords differ'),
};
const RULES = { currentPassword: (v) => !v && 'Enter your current password', ...NEW_PASSWORD_RULES };

/** The three password fields: on the Change password page, and in the pop-up of the account menu. */
export default function PasswordForm({ currentLabel = 'Current password', submitLabel, onSaved, onCancel, onBusy }) {
  const { changePassword } = useAuth();
  const form = useFields({ currentPassword: '', newPassword: '', confirm: '' }, RULES, 'pw');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  function working(on) {
    setBusy(on);
    onBusy?.(on);
  }

  async function submit(e) {
    e.preventDefault();
    if (busy || !form.check()) return;
    setError(null);
    working(true);
    try {
      const user = await changePassword(form.values.currentPassword, form.values.newPassword);
      working(false);
      onSaved(user);
    } catch (err) {
      setError(errorMessage(err));
      working(false);
    }
  }

  return (
    <form className="tq-form" onSubmit={submit} noValidate>
      {error && (
        <Band tone="bad">
          <p>{error}</p>
        </Band>
      )}
      <Field label={currentLabel} {...form.field('currentPassword')}>
        <PasswordInput {...form.input('currentPassword')} autoComplete="current-password" autoFocus />
      </Field>
      <Field label="New password" help={NEW_PASSWORD_HELP} {...form.field('newPassword')}>
        <PasswordInput {...form.input('newPassword')} autoComplete="new-password" />
      </Field>
      <Field label="New password again" {...form.field('confirm')}>
        <PasswordInput {...form.input('confirm')} autoComplete="new-password" />
      </Field>
      {onCancel ? (
        <div className="tq-form-foot">
          <Button onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" kind="primary" loading={busy}>
            {submitLabel}
          </Button>
        </div>
      ) : (
        <Button type="submit" kind="primary" size="lg" block loading={busy}>
          {submitLabel}
        </Button>
      )}
    </form>
  );
}
