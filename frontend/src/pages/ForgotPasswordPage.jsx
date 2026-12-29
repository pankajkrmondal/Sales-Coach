import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AuthShell } from '../components/ui.jsx';
import { NEW_PASSWORD_HELP, NEW_PASSWORD_RULES } from '../components/PasswordForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { errorMessage } from '../services/api.js';
import { homePathFor, safeNext } from '../constants/roles.js';
import { Band, Button, Field, PasswordInput, TextLink } from '../tq/ui.jsx';
import useFields, { isEmail } from '../tq/useFields.js';
import { AUTH_FEATURES } from './LoginPage.jsx';

/** "Forgot password?" (G-08): the email, then the code from it and a new password. Signs the person in. */
export default function ForgotPasswordPage() {
  const { user, resetPassword } = useAuth();
  const location = useLocation();
  const emailForm = useFields({ email: location.state?.email ?? '' }, { email: (v) => !isEmail(v) && 'Enter your email' }, 'forgot');
  const resetForm = useFields(
    { code: '', newPassword: '', confirm: '' },
    { code: (v) => !/^\d{6}$/.test(v.trim()) && 'Enter the 6-digit code', ...NEW_PASSWORD_RULES },
    'reset',
  );
  const [sentTo, setSentTo] = useState(null);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // 'send' | 'save'

  // Also after a reset: back to the page that was asked for before sign-in, if any
  if (user) return <Navigate to={safeNext(location.state?.from) ?? homePathFor(user.role)} replace />;

  async function run(what, fn) {
    if (busy) return;
    setError(null);
    setBusy(what);
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const sendCode = (email) =>
    run('send', async () => {
      const res = await api.post('/auth/forgot-password', { email });
      setNotice(res.data.message);
      setSentTo(email);
    });
  const submitEmail = (e) => {
    e.preventDefault();
    if (emailForm.check()) sendCode(emailForm.values.email.trim());
  };
  const submitReset = (e) => {
    e.preventDefault();
    if (resetForm.check()) run('save', () => resetPassword(sentTo, resetForm.values.code.trim(), resetForm.values.newPassword));
  };

  return (
    <AuthShell
      title="Set a new"
      accent="password"
      lead="We send a code to your email. With it you choose a new password."
      features={AUTH_FEATURES}
      heading={sentTo ? 'Choose a new password' : 'Forgot your password?'}
      sub={sentTo || 'Enter your work email. We send you a 6-digit code.'}
    >
      {error && (
        <Band tone="bad">
          <p>{error}</p>
        </Band>
      )}
      {sentTo ? (
        <form key="reset" className="tq-form" onSubmit={submitReset} noValidate>
          <p className="tq-small" role="status">{notice} It works for 15 minutes.</p>
          <Field label="Code from the email" {...resetForm.field('code')}>
            <input className="tq-input" {...resetForm.input('code')} inputMode="numeric" autoComplete="one-time-code" autoFocus />
          </Field>
          <Field label="New password" help={NEW_PASSWORD_HELP} {...resetForm.field('newPassword')}>
            <PasswordInput {...resetForm.input('newPassword')} autoComplete="new-password" />
          </Field>
          <Field label="New password again" {...resetForm.field('confirm')}>
            <PasswordInput {...resetForm.input('confirm')} autoComplete="new-password" />
          </Field>
          <Button type="submit" kind="primary" size="lg" block loading={busy === 'save'}>
            Save and log in
          </Button>
          <p className="tq-small">
            No email after a minute? Look in your spam folder, or{' '}
            <TextLink onClick={() => sendCode(sentTo)} disabled={Boolean(busy)}>send a new code</TextLink>.
            {' '}You can also ask your admin to reset your password.
          </p>
        </form>
      ) : (
        <form key="email" className="tq-form" onSubmit={submitEmail} noValidate>
          <Field label="Work email" {...emailForm.field('email')}>
            <input className="tq-input" type="email" {...emailForm.input('email')} placeholder="you@company.com" autoComplete="email" autoFocus />
          </Field>
          <Button type="submit" kind="primary" size="lg" block loading={busy === 'send'}>
            Send the code
          </Button>
        </form>
      )}
      <p className="mw-auth-more">
        <Link to="/login" state={location.state}>Back to log in</Link>
      </p>
    </AuthShell>
  );
}
