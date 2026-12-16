import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useProto, companyName } from '../store.jsx';
import { Card, LinkButton, PageHead, Pill } from '../ui.jsx';
import { productInfo, productLastChange } from '../selectors.js';

/**
 * Products list. No board: built from the board blocks. Content from the real app's
 * Products screen (search, companies as tags, empty states).
 */
export default function Products() {
  const { state } = useProto();
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const rows = state.products.filter(
    (p) =>
      !term ||
      p.name.toLowerCase().includes(term) ||
      p.companies.some((id) => companyName(state, id).toLowerCase().includes(term)),
  );

  return (
    <>
      <PageHead
        title="Products"
        sub="Each product becomes a course: add it, the AI builds it, you review it and go live, then keep it up to date."
        extra={
          <LinkButton to="/prototype/admin/products/new" kind="primary">
            Add a product
          </LinkButton>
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
        <div className="tq-table-wrap">
          <table className="tq-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Step</th>
                <th scope="col">Waiting for</th>
                <th scope="col">Companies</th>
                <th scope="col">Last change</th>
                <th scope="col">
                  <span className="tq-sr">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="tq-empty">
                    {state.products.length ? 'No product matches' : 'No products yet'}
                  </td>
                </tr>
              )}
              {rows.map((p) => {
                const info = productInfo(p);
                return (
                  <tr key={p.id}>
                    <th scope="row">
                      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Link to={`/prototype/admin/products/${p.id}`} style={{ color: '#120E35' }}>
                          {p.name}
                        </Link>
                        <span className="tq-li-detail" style={{ fontWeight: 400 }}>
                          {p.website || 'Documents only'}
                        </span>
                      </span>
                    </th>
                    <td>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <Pill tone={info.tone}>{info.step}</Pill>
                        <span>{info.detail}</span>
                      </span>
                    </td>
                    <td>{info.waiting}</td>
                    <td>
                      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {p.companies.map((id) => (
                          <span key={id} className="tq-tag" style={{ height: 26, fontSize: 12 }}>
                            {companyName(state, id)}
                            {id === p.owner && ' (owner)'}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="tq-muted">{productLastChange(state, p)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <LinkButton to={`/prototype/admin/products/${p.id}`} size="sm" w6 aria-label={`Open ${p.name}`}>
                        Open
                      </LinkButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
