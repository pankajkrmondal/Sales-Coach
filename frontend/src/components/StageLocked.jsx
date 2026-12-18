import { Button } from 'antd';
import { ArrowRightOutlined, LockOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';

/** Full-width notice for a stage that is not open yet. */
export default function StageLocked({ stage, title, text, cta, to, note }) {
  const navigate = useNavigate();
  return (
    <div className="mw-locked">
      <div className="mw-locked-card">
        <span className="mw-locked-icon"><LockOutlined /></span>
        <div className="mw-eyebrow">{stage}</div>
        <h2>{title}</h2>
        <p>{text}</p>
        <Button type="primary" size="large" onClick={() => navigate(to)}>{cta} <ArrowRightOutlined /></Button>
        {note && <p className="mw-locked-note">{note}</p>}
      </div>
    </div>
  );
}
