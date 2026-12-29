import { Link } from 'react-router-dom';
import { errorMessage } from '../services/api.js';
import { Failed } from '../tq/ui.jsx';
import '../tq/tq.css';

/** A learner page that could not be loaded: what happened, "Try again", and the way back to Home when `home` is set. */
export default function LoadFailed({ title, error, onRetry, retrying, home = false }) {
  return (
    <div className="tq tq-themed tq-in-app">
      <Failed title={title} onRetry={onRetry} retrying={retrying}>
        {errorMessage(error)}{home && <> <Link to="/learn">Back to Home</Link></>}
      </Failed>
    </div>
  );
}
