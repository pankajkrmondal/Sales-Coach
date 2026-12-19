import { useLocation } from 'react-router-dom';
import { LinkButton } from '../../tq/ui.jsx';
import Icon from '../../tq/icons.jsx';

/** An admin address that does not exist (a typo or an old bookmark): say so, inside the shell. */
export default function NotHere() {
  const { pathname } = useLocation();
  return (
    <section className="tq-card" style={{ alignItems: 'flex-start', padding: '32px 28px' }}>
      <span className="tq-dot todo" style={{ width: 44, height: 44 }} aria-hidden="true">
        <Icon name="search" size={20} />
      </span>
      <h1 className="tq-h1">This page is not here</h1>
      <p className="tq-lead">
        Nothing is at <code>{pathname}</code>. It may have moved, or the address has a typo.
      </p>
      <LinkButton to="/admin" kind="primary">
        Go to your home
      </LinkButton>
    </section>
  );
}
