import { LockOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { Button } from './scoped.jsx';

/** Full-width notice for a stage that is not open yet. */
export default function StageLocked({ stage, title, text, missing = [], cta, to, note }) {
  const navigate = useNavigate();
  return (
    <div className="mw-locked">
      <div className="mw-locked-card">
        <span className="mw-locked-icon"><LockOutlined /></span>
        <div className="mw-eyebrow">{stage}</div>
        <h1>{title}</h1>
        <p>{text}</p>
        {missing.length > 0 && (
          <ul className="mw-locked-missing" aria-label="Still missing">
            {missing.map((m) => <li key={m.key}>{m.text}</li>)}
          </ul>
        )}
        <Button kind="primary" size="lg" arrow onClick={() => navigate(to)}>{cta}</Button>
        {note && <p className="mw-locked-note">{note}</p>}
      </div>
    </div>
  );
}
