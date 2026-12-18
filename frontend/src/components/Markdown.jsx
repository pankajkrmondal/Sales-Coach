import { ExportOutlined } from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * Renders AI-written Markdown (lessons, assistant answers). Raw HTML is not
 * rendered, so content cannot inject markup. Links open in a new tab, marked with an icon.
 */
function NewTabLink({ node, children, ...props }) {
  return (
    <a {...props} target="_blank" rel="noreferrer">
      {children}
      <ExportOutlined className="md-newtab" aria-label="(opens in a new tab)" />
    </a>
  );
}

export default function Markdown({ children, compact = false }) {
  return (
    <div className={compact ? 'md md-compact' : 'md'} style={{ lineHeight: 1.65 }}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{ a: NewTabLink }}
      >
        {children || ''}
      </ReactMarkdown>
    </div>
  );
}
