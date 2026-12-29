import * as ui from '../tq/ui.jsx';
import '../tq/tq.css';

/**
 * The shared parts of tq/ui.jsx for learner pages that keep their own layout (mw- classes): each part brings its
 * colours along (tq tq-themed), so that the page itself does not have to sit in a .tq box. A page inside one
 * takes them from tq/ui.jsx.
 */
const inline = (Part) => function Scoped(props) {
  return <span className="tq tq-themed tq-scope"><Part {...props} /></span>;
};
const block = (Part, className = 'tq-scope') => function Scoped(props) {
  return <div className={`tq tq-themed ${className}`}><Part {...props} /></div>;
};

export const Button = inline(ui.Button);
export const IconButton = inline(ui.IconButton);
export const Seg = inline(ui.Seg);
export const Band = block(ui.Band, 'tq-scope-band');
export const Empty = block(ui.Empty);
export const Loading = block(ui.Loading);
