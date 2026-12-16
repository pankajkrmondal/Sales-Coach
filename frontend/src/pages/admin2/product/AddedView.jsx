import dayjs from 'dayjs';

export default function AddedView({ product }) {
  const companies = product?.organizations || [];
  const sources = product?.sources || {};

  const rows = [
    ['Website', product?.website_url ? `${product.website_url}` : 'None'],
    ['Documents', sources?.documents?.length ? sources.documents.join(', ') : 'None'],
    ['Companies', companies.map((c) => c.name).join(', ') || 'None'],
    product?.added_at && ['Added', dayjs(product.added_at).format('D MMM YYYY')],
  ].filter(Boolean);

  return (
    <section className="tq-card">
      <h2 className="tq-h2">What was added</h2>
      <div className="tq-info-rows">
        {rows.map(([k, v]) => (
          <div key={k} className="tq-info-row">
            <span className="tq-info-label">{k}</span>
            <span className="tq-info-value">{v}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
