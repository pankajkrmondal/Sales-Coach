import { Link } from 'react-router-dom';
import { useQueries, useQuery } from '@tanstack/react-query';
import api from '../../services/api.js';
import { Card, CardHead, IconTile, PageHead, Pill, TBox } from '../../tq/ui.jsx';

/**
 * Learning tracks: every product's tracks (Product knowledge and Sales), one row each.
 * A track opens on its product's page. New tracks (Support, Onboarding…) come later.
 */
const TRACK_LOOK = { product: { icon: 'products', tone: 'learn' }, sales: { icon: 'target', tone: 'cert' } };

function statusOf(mods) {
  if (!mods.length) return ['new', 'No modules yet'];
  const live = mods.filter((m) => m.status === 'published').length;
  if (live === mods.length) return ['good', 'Live'];
  if (!live) return ['warn', 'In review'];
  return ['warn', `${live} of ${mods.length} live`];
}

export default function Tracks() {
  const products = useQuery({
    queryKey: ['admin-products'],
    queryFn: async () => (await api.get('/admin/products')).data.products,
  });
  const withProgram = (products.data || []).filter((p) => p.program?.id);
  const tracks = useQueries({
    queries: withProgram.map((p) => ({
      queryKey: ['tracks', p.program.id],
      queryFn: async () => (await api.get(`/admin/programs/${p.program.id}/tracks`)).data.tracks,
    })),
  });
  const rows = withProgram.flatMap((p, i) => (tracks[i]?.data || []).map((t) => ({ product: p, track: t })));
  const loading = products.isLoading || tracks.some((t) => t.isLoading);

  return (
    <>
      <PageHead
        kicker="Manage"
        title="Learning tracks"
        lead="Every product has its tracks: Product knowledge from the website and documents, and Sales. Open one to see its modules."
        // G-06 (28 Dec 2026): RETIRED until tracks can be added. extra={<Button kind="primary" after="plus" disabled title="New tracks come in a later release">New track</Button>}
      />
      <Card aria-labelledby="at-h">
        <CardHead id="at-h" icon="list" title="All tracks" sub={loading ? 'Loading…' : `${rows.length} track${rows.length === 1 ? '' : 's'} across ${withProgram.length} product${withProgram.length === 1 ? '' : 's'}`} />
        {products.isError && <p className="tq-error" role="alert">Could not load the products.</p>}
        <TBox label="All tracks" minWidth={720} cols={[{ label: 'Track' }, { label: 'Product' }, { label: 'Modules', num: true }, { label: 'Lessons', num: true }, { label: 'Status' }]}>
          {rows.map(({ product, track }) => {
            const look = TRACK_LOOK[track.id] || { icon: 'learn', tone: 'plum' };
            const [tone, label] = statusOf(track.modules);
            return (
              <tr key={`${product.id}:${track.id}`}>
                <th scope="row">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                    <IconTile icon={look.icon} tone={look.tone} size={32} />
                    <Link to={`/admin/products/${product.id}?view=tracks&track=${track.id}`}>{track.name}</Link>
                  </span>
                </th>
                <td><Link to={`/admin/products/${product.id}`}>{product.name}</Link></td>
                <td className="num">{track.modules.length}</td>
                <td className="num">{track.modules.reduce((n, m) => n + (m.lessons || 0), 0)}</td>
                <td><Pill tone={tone}>{label}</Pill></td>
              </tr>
            );
          })}
        </TBox>
      </Card>
    </>
  );
}
