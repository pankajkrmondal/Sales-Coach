import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AuthShell } from '../components/ui.jsx';
import { AUTH_FEATURES } from './LoginPage.jsx';
import { useQuery } from '@tanstack/react-query';
import api, { errorMessage } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { homePathFor } from '../constants/roles.js';
import { Band, Button, Empty, Failed, Field, LinkButton, Loading, PasswordInput, TextLink } from '../tq/ui.jsx';
import useFields, { isEmail } from '../tq/useFields.js';

const APP_NAME = 'AAPNA AI TrainIQ';

const STEPS = ['Your details', 'Verify your email', 'Wait for approval'];

/**
 * Public sign-up ("Register & Select Product", doc 09 step 3.3): details →
 * 6-digit email code → wait for SuperAdmin approval.
 */
export default function SignupPage() {
  const { user } = useAuth();
  const details = useFields(
    { productId: '', name: '', email: '', password: '' },
    {
      name: (v) => v.trim().length < 2 && 'Enter your name',
      email: (v) => !isEmail(v) && 'Enter your email',
      password: (v) => v.length < 8 && 'Use at least 8 characters',
    },
    'signup',
  );
  const codeForm = useFields({ code: '' }, { code: (v) => !/^\d{6}$/.test(v) && 'Enter the 6-digit code' }, 'verify');
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { data: status, isLoading, error: statusError, refetch, isFetching } = useQuery({
    queryKey: ['signup-status'],
    queryFn: () => api.get('/auth/signup-status').then((r) => r.data),
  });

  if (user) return <Navigate to={homePathFor(user.role)} replace />;

  async function run(fn) {
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const send = (form, fn) => (e) => {
    e.preventDefault();
    if (!busy && form.check()) run(fn);
  };
  const register = send(details, async () => {
    const { productId, name, email: typed, password } = details.values;
    const address = typed.trim();
    const r = await api.post('/auth/register', { productId: productId || status.products[0].id, name: name.trim(), email: address, password });
    setEmail(address);
    setNotice(r.data.message);
    setStep(1);
  });
  const verify = send(codeForm, async () => {
    const r = await api.post('/auth/verify-email', { email, code: codeForm.values.code });
    setNotice(r.data.message);
    setStep(2);
  });
  const resend = () =>
    run(async () => {
      const r = await api.post('/auth/resend-code', { email });
      setNotice(r.data.message);
    });

  const open = !!status?.enabled && status.products.length > 0;
  let body;
  if (isLoading) body = <Loading />;
  else if (statusError) {
    body = <Failed onRetry={refetch} retrying={isFetching}>{errorMessage(statusError)}</Failed>;
  } else if (!open) {
    body = <Empty title="Sign-up is closed at the moment">Ask your administrator for an account.</Empty>;
  } else if (step === 0) {
    body = (
      <form className="tq-form" onSubmit={register} noValidate>
        <Field label="Product you sell" {...details.field('productId')}>
          <select className="tq-select" {...details.input('productId')} value={details.values.productId || status.products[0].id}>
            {status.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Full name" {...details.field('name')}>
          <input className="tq-input" {...details.input('name')} autoComplete="name" />
        </Field>
        <Field label="Work email" {...details.field('email')}>
          <input className="tq-input" type="email" {...details.input('email')} autoComplete="email" />
        </Field>
        <Field label="Password" help="At least 8 characters." {...details.field('password')}>
          <PasswordInput {...details.input('password')} autoComplete="new-password" />
        </Field>
        <Button type="submit" kind="primary" size="lg" block loading={busy}>Create account</Button>
      </form>
    );
  } else if (step === 1) {
    body = (
      <form className="tq-form" onSubmit={verify} noValidate>
        {notice && <p className="tq-small">{notice}</p>}
        <Field label={`Code sent to ${email}`} {...codeForm.field('code')}>
          <input className="tq-input" {...codeForm.input('code')} inputMode="numeric" maxLength={6} autoComplete="one-time-code" autoFocus />
        </Field>
        <Button type="submit" kind="primary" size="lg" block loading={busy}>Verify email</Button>
        <p className="mw-auth-more"><TextLink onClick={resend} disabled={busy}>Send a new code</TextLink></p>
      </form>
    );
  } else {
    body = <Empty title="Email verified" action={<LinkButton to="/login" kind="primary">Go to log in</LinkButton>}>{notice}</Empty>;
  }

  return (
    <AuthShell
      title="Start selling with"
      accent="confidence"
      lead={`Create your ${APP_NAME} account. An administrator approves new accounts before training opens.`}
      features={AUTH_FEATURES}
      heading="Create your account"
      sub={open ? `Step ${step + 1} of 3: ${STEPS[step].toLowerCase()}` : undefined}
    >
      {error && (
        <Band tone="bad">
          <p>{error}</p>
        </Band>
      )}
      {body}
      <p className="mw-auth-more">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
