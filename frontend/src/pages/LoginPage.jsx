import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CommentOutlined, ReadOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { AuthShell } from '../components/ui.jsx';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import api, { errorMessage } from '../services/api.js';
import { homePathFor, safeNext } from '../constants/roles.js';
import { Band, Button, Field, PasswordInput } from '../tq/ui.jsx';
import useFields, { isEmail } from '../tq/useFields.js';

const APP_NAME = 'AAPNA AI TrainIQ';

export const AUTH_FEATURES = [
  { icon: <ReadOutlined />, color: 'violet', title: 'Learn the product', text: 'Short modules with a quiz to move on' },
  { icon: <CommentOutlined />, color: 'cyan', title: 'Practise with AI buyers', text: 'Realistic chats, scored on six sales skills' },
  { icon: <SafetyCertificateOutlined />, color: 'green', title: 'Get certified', text: 'A certificate anyone can verify by QR code' },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  // The page asked for before sign-in: from RequireAuth (state) or an expired session (?next=)
  const next = safeNext(location.state?.from) ?? safeNext(params.get('next'));
  const form = useFields(
    { email: '', password: '' },
    { email: (v) => !isEmail(v) && 'Enter your email', password: (v) => !v && 'Enter your password' },
    'login',
  );
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const { data: signup } = useQuery({
    queryKey: ['signup-status'],
    queryFn: () => api.get('/auth/signup-status').then((r) => r.data),
    staleTime: 60_000,
  });

  if (user) return <Navigate to={next ?? homePathFor(user.role)} replace />;

  async function submit(e) {
    e.preventDefault();
    if (submitting || !form.check()) return;
    setError(null);
    setSubmitting(true);
    try {
      const u = await login(form.values.email.trim(), form.values.password);
      // RequireAuth sends a user who must change their password there first, keeping the page
      navigate(next ?? homePathFor(u.role), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Turn every rep into a"
      accent="confident seller"
      lead={`${APP_NAME} trains your team on the product, lets them practise with AI buyers, and certifies who is ready to sell.`}
      features={AUTH_FEATURES}
      heading="Welcome back"
      sub="Log in to continue your training."
    >
      <form className="tq-form" onSubmit={submit} noValidate>
        {error && (
          <Band tone="bad">
            <p>{error}</p>
          </Band>
        )}
        <Field label="Work email" {...form.field('email')}>
          <input className="tq-input" type="email" {...form.input('email')} placeholder="you@company.com" autoComplete="email" autoFocus />
        </Field>
        <Field label="Password" {...form.field('password')}>
          <PasswordInput {...form.input('password')} autoComplete="current-password" />
        </Field>
        <Button type="submit" kind="primary" size="lg" block loading={submitting}>
          Log in
        </Button>
      </form>
      {signup?.passwordReset === true && (
        <p className="mw-auth-more">
          <Link to="/forgot-password" state={{ from: next, email: form.values.email.trim() }}>Forgot password?</Link>
        </p>
      )}
      {signup?.passwordReset === false && <p className="mw-auth-more">Forgot your password? Ask your admin to reset your password.</p>}
      {signup?.enabled && signup.products.length > 0 && (
        <p className="mw-auth-more">
          New here? <Link to="/signup">Create an account</Link>
        </p>
      )}
    </AuthShell>
  );
}
