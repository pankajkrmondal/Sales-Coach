import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { PageHead, Card, Pill, LinkButton } from '../../tq/ui.jsx';
import Icon from '../../tq/icons.jsx';
import api from '../../services/api.js';
import './Products.css';

/** "Today", "Yesterday", "5 days ago", else "12 Dec 2026": when the product last changed (for now, when it was added). */
function productLastChange(p) {
  const ts = p.updated_at || p.created_at;
  if (!ts) return '—';
  const days = dayjs().startOf('day').diff(dayjs(ts).startOf('day'), 'day');
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  return dayjs(ts).format('D MMM YYYY');
}

export default function Products() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch products
  const { data: products = [], isLoading, error } = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => api.get('/admin/products').then((r) => r.data.products || []),
  });

  // Filter by search term
  const filtered = useMemo(() => {
    if (!searchTerm.trim()) return products;
    const term = searchTerm.toLowerCase();
    return products.filter((p) => {
      const matchName = p.name?.toLowerCase().includes(term);
      const matchCompany = p.companies?.some((c) => c.name?.toLowerCase().includes(term));
      return matchName || matchCompany;
    });
  }, [products, searchTerm]);

  return (
    <>
      <PageHead
        title="Products"
        sub="Each product becomes a course: add it, the AI builds it, you review it and go live, then keep it up to date."
        extra={<LinkButton to="/admin/products/new" kind="primary">Add a product</LinkButton>}
      />

      <Card>
        <div className="tq-products-search">
          <div className="tq-field" style={{ maxWidth: 360 }}>
            <label htmlFor="p-search" className="tq-label sm">Search</label>
            <input
              id="p-search"
              className="tq-input"
              type="search"
              placeholder="Search products or companies"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="tq-band" style={{ marginBottom: 20 }}>
            <Icon name="error" size={20} stroke="#C92A2A" />
            <div>
              <strong>Could not load products</strong>
              <p>Please try again or contact support.</p>
            </div>
          </div>
        )}

        {isLoading ? (
          <div style={{ padding: '40px 0', textAlign: 'center' }}>
            <p>Loading products...</p>
          </div>
        ) : (
          <div className="tq-table-wrap">
            <table className="tq-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Step</th>
                  <th scope="col">Waiting for</th>
                  <th scope="col">Companies</th>
                  <th scope="col">Last change</th>
                  <th scope="col"><span className="tq-sr">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="tq-empty">
                      {products.length ? 'No product matches' : 'No products yet'}
                    </td>
                  </tr>
                )}
                {filtered.map((p) => {
                  const info = p.step || { tone: 'mist', step: 'Unknown', detail: '', waiting: '' };
                  return (
                    <tr key={p.id}>
                      <th scope="row">
                        <button
                          type="button"
                          className="tq-table-link"
                          onClick={() => navigate(`/admin/products/${p.id}`)}
                        >
                          <span className="tq-table-link-main">{p.name}</span>
                          <span className="tq-table-link-detail">{p.website_url || 'Documents only'}</span>
                        </button>
                      </th>
                      <td>
                        <div className="tq-table-cell-flex">
                          <Pill tone={info.tone}>{info.step}</Pill>
                          {info.detail && <span>{info.detail}</span>}
                        </div>
                      </td>
                      <td>{info.waiting}</td>
                      <td>
                        <div className="tq-tags">
                          {p.companies?.map((company) => (
                            <span key={company.id} className="tq-tag">
                              {company.name}
                              {company.owner && ' (owner)'}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="tq-muted">{productLastChange(p)}</td>
                      <td className="tq-table-action">
                        <button
                          type="button"
                          className="tq-table-action-btn"
                          onClick={() => navigate(`/admin/products/${p.id}`)}
                          title="Open product"
                        >
                          <Icon name="arrow" size={16} />
                          <span className="tq-sr">Open</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
