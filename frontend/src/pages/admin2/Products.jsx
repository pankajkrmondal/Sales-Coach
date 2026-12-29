import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import dayjs from 'dayjs';
import { Button, Card, LinkButton, PageHead, Pill } from '../../tq/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { NO_PRODUCT_YET, ORG_ADMIN_ROLES, ROLES } from '../../constants/roles.js';
import api, { errorMessage } from '../../services/api.js';
import { productLink } from './product/steps.js';
import DeleteProductDialog, { forgetProduct } from './DeleteProductDialog.jsx';

/** "Today", "Yesterday", "5 days ago", else "12 Dec 2026". */
function dayAdded(ts) {
  if (!ts) return '—';
  const days = dayjs().startOf('day').diff(dayjs(ts).startOf('day'), 'day');
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  return dayjs(ts).format('D MMM YYYY');
}

/** "https://www.example.com/a/b" -> "example.com", so a long address cannot widen the table. */
function siteLabel(url) {
  if (!url) return 'Documents only';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

const nowrap = { whiteSpace: 'nowrap' };

/** Products list, laid out as in the prototype. */
export default function Products() {
  const { user } = useAuth();
  const isManager = user?.role === ROLES.PRODUCT_MANAGER;
  const [q, setQ] = useState('');
  const [deleting, setDeleting] = useState(null); // F-24: the product whose Delete dialog is open
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { data: products = [], isLoading, error, refetch } = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => api.get('/admin/products').then((r) => r.data.products || []),
    // Follow a build that is running
    refetchInterval: (query) => (query.state.data?.some((p) => p.step?.busy) ? 10_000 : false),
  });
  const term = q.trim().toLowerCase();
  const rows = products.filter(
    (p) => !term || p.name.toLowerCase().includes(term) || p.companies.some((c) => c.name.toLowerCase().includes(term)),
  );

  return (
    <>
      <PageHead
        title="Products"
        sub={
          isManager
            ? 'The products assigned to you. Review what the AI writes, and keep each course up to date.'
            : 'Each product becomes a course: add it, the AI builds it, you review it and go live, then keep it up to date.'
        }
        extra={
          ORG_ADMIN_ROLES.includes(user?.role) && (
            <LinkButton to="/admin/products/new" kind="primary">
              Add a product
            </LinkButton>
          )
        }
      />
      <Card>
        <div className="tq-field" style={{ maxWidth: 360 }}>
          <label htmlFor="p-search" className="tq-label sm">
            Search
          </label>
          <input
            id="p-search"
            className="tq-input"
            type="search"
            placeholder="Search products or companies"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {error && (
          <div role="alert" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <p className="tq-error">The products could not be loaded. {errorMessage(error)}</p>
            <Button size="sm" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        )}
        <div className="tq-table-wrap">
          <table className="tq-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col" style={{ minWidth: 220 }}>Step</th>
                <th scope="col" style={{ minWidth: 170 }}>Waiting for</th>
                <th scope="col">Companies</th>
                <th scope="col" style={nowrap}>Added</th>
                <th scope="col">
                  <span className="tq-sr">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && !error && (
                <tr>
                  <td colSpan={6} className="tq-empty">
                    {isLoading ? 'Loading…' : products.length ? 'No product matches' : isManager ? NO_PRODUCT_YET : 'No products yet'}
                  </td>
                </tr>
              )}
              {rows.map((p) => (
                <tr key={p.id}>
                  <th scope="row">
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 280 }}>
                      <Link to={`/admin/products/${p.id}`} style={{ color: 'var(--tq-plum)' }}>
                        {p.name}
                      </Link>
                      <span
                        className="tq-li-detail"
                        title={p.website_url || undefined}
                        style={{ fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      >
                        {siteLabel(p.website_url)}
                      </span>
                    </span>
                  </th>
                  <td>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ flexShrink: 0 }}>
                        <Pill tone={p.step.tone}>{p.step.step}</Pill>
                      </span>
                      <span>{p.step.detail}</span>
                    </span>
                  </td>
                  {/* Only a Super Admin can go live (P3) */}
                  <td>{p.step.key === 'ready' && user?.role !== ROLES.SUPER_ADMIN ? 'A Super Admin: go live' : p.step.waitingAt && p.canEdit ? <Link to={productLink(p.id, p.step.waitingAt)}>{p.step.waiting}</Link> : p.step.waiting}</td>
                  <td>
                    <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {p.companies.map((c) => (
                        <span key={c.id} className="tq-tag" style={{ minHeight: 26, padding: '2px 12px', fontSize: 'var(--tq-t-label)', ...nowrap }}>
                          {c.name}
                          {c.owner && ' (owner)'}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td className="tq-muted" style={nowrap}>{dayAdded(p.created_at)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <span style={{ display: 'inline-flex', gap: 8, justifyContent: 'flex-end' }}>
                      <LinkButton to={`/admin/products/${p.id}`} size="sm" w6 aria-label={`Open ${p.name}`}>
                        Open
                      </LinkButton>
                      {/* F-24: drafts nobody has learned from, for the Super Admin (the server decides) */}
                      {p.canDelete && (
                        <Button kind="danger-outline" size="sm" aria-label={`Delete ${p.name}`} onClick={() => setDeleting(p)}>
                          Delete
                        </Button>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <DeleteProductDialog
        product={deleting}
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(gone) => {
          setDeleting(null);
          message.success(`${gone.name} is deleted.`);
          queryClient.setQueryData(['admin-products'], (list) => list?.filter((x) => x.id !== gone.id));
          forgetProduct(queryClient, gone.id);
          queryClient.invalidateQueries({ queryKey: ['admin-products'] });
        }}
      />
    </>
  );
}
