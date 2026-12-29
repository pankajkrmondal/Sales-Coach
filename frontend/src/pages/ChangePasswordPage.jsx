import { useLocation, useNavigate } from 'react-router-dom';
import { AuthShell } from '../components/ui.jsx';
import PasswordForm from '../components/PasswordForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { homePathFor, safeNext } from '../constants/roles.js';
import { TextLink } from '../tq/ui.jsx';
import { AUTH_FEATURES } from './LoginPage.jsx';

/**
 * Choose a new password. Required after an admin creates the account or resets its
 * password (G1); also reachable from the user menu at any time.
 */
export default function ChangePasswordPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const forced = Boolean(user?.must_change_password);

  return (
    <AuthShell
      title={forced ? 'Set your own' : 'Change your'}
      accent="password"
      lead={forced
        ? 'Your admin gave you a starting password. Choose your own before you continue.'
        : 'Choose a new password for your account. You stay logged in.'}
      features={AUTH_FEATURES}
      heading={forced ? 'Choose a new password' : 'Change password'}
      sub={user?.email}
    >
      <PasswordForm
        currentLabel={forced ? 'Starting password (from your admin)' : 'Current password'}
        submitLabel="Save password"
        // Back to the page that was asked for before the forced change, if any
        onSaved={(u) => navigate(safeNext(location.state?.from) ?? homePathFor(u.role), { replace: true })}
      />
      <p className="mw-auth-more">
        {forced
          ? <TextLink onClick={() => { logout(); navigate('/login'); }}>Log out</TextLink>
          : <TextLink onClick={() => navigate(-1)}>Back</TextLink>}
      </p>
    </AuthShell>
  );
}
