import { useAuth } from '../../context/AuthContext.jsx';
import { roleLabel } from '../../constants/roles.js';
import { LinkButton } from '../../tq/ui.jsx';
import Icon from '../../tq/icons.jsx';

/**
 * A page this role may not open, as in the prototype (ProtoShell): who may open it, and the way
 * home. The server refuses the data as well. `roles` names who may open it; `what` names the page.
 */
export default function Refused({ roles = ['super_admin'], what = 'this page' }) {
  const { user } = useAuth();
  return (
    <section className="tq-card" style={{ alignItems: 'flex-start', padding: '32px 28px' }}>
      <span className="tq-dot todo" style={{ width: 44, height: 44 }} aria-hidden="true">
        <Icon name="lock" size={20} />
      </span>
      <h1 className="tq-h1">
        Only the {roles.map(roleLabel).join(' or ')} can open {what}
      </h1>
      <p className="tq-lead">You are signed in as {roleLabel(user?.role)}. This page is not in your menu.</p>
      <LinkButton to="/admin" kind="primary">
        Go to your home
      </LinkButton>
    </section>
  );
}
