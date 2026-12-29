import { Button } from '../tq/ui.jsx';
import usePageTitle from '../tq/usePageTitle.js';
import { Brand } from './ui.jsx';

/**
 * A whole page with one message and one button: the server is away, the page could not be shown (G-06),
 * or there is no such page. failed={false}: nothing broke, so it is not read out as an alarm.
 */
export default function FullPageMessage({ title, text, action, onAction, failed = true }) {
  usePageTitle(title);
  return (
    <div className="mw-center-screen mw-glow tq tq-themed">
      <div role={failed ? 'alert' : undefined} className="mw-page-message">
        <Brand />
        <h1 className="tq-h1">{title}</h1>
        <p className="tq-p">{text}</p>
        <Button kind="primary" size="lg" onClick={onAction}>{action}</Button>
      </div>
    </div>
  );
}
