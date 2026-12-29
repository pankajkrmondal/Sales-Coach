import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import dayjs from 'dayjs';
import api, { errorMessage } from '../../../services/api.js';
import { Button, Card, CardHead, Pill } from '../../../tq/ui.jsx';
import { downloadCertificate } from '../../learner/ReadinessPage.jsx';

const nowrap = { whiteSpace: 'nowrap' };

/**
 * F-21 step 5: certificates given for this product, in Keep up to date. Each row: learner, company, issued,
 * Pilot or not, status; Revoke asks first. Same API as the classic admin (CertificatesPanel in
 * pages/admin/WebsiteUpdates.jsx): GET /admin/products/:id/certificates, POST /admin/certificates/:id/revoke.
 */
export default function CertificatesCard({ product }) {
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const key = ['product-certificates', product.id];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => (await api.get(`/admin/products/${product.id}/certificates`)).data.certificates || [],
  });
  const revoke = useMutation({
    mutationFn: (id) => api.post(`/admin/certificates/${id}/revoke`),
    onSuccess: () => message.success('The certificate is revoked.'),
    onError: (err) => message.error(`The certificate was not revoked. ${errorMessage(err)}`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  const ask = (c) =>
    modal.confirm({
      title: `Revoke ${c.user?.name || 'this learner'}'s certificate?`,
      content: 'The verification page will show it as revoked. To be certified again, the learner must pass a new certification call.',
      okText: 'Revoke',
      okButtonProps: { danger: true },
      cancelText: 'Cancel',
      onOk: () => revoke.mutateAsync(c.id).catch(() => {}),
    });

  const list = q.data || [];
  const valid = list.filter((c) => c.status === 'valid').length;
  return (
    <Card aria-labelledby="cert-h">
      <CardHead
        id="cert-h"
        icon="award"
        tone="cert"
        title="Certificates"
        sub={
          list.length
            ? `${valid} valid of ${list.length} given. A revoked certificate shows as revoked on its verification page.`
            : 'Certificates given to learners who passed the certification call.'
        }
      />
      {q.isError && (
        <div role="alert" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <p className="tq-error">The certificates could not be loaded. {errorMessage(q.error)}</p>
          <Button size="sm" onClick={() => q.refetch()}>Try again</Button>
        </div>
      )}
      {q.isLoading && <p className="tq-small" role="status">Loading…</p>}
      {q.isSuccess && !list.length && <p className="tq-li-detail">No certificates yet.</p>}
      {list.length > 0 && (
        <div className="tq-table-wrap">
          <table className="tq-table" aria-labelledby="cert-h">
            <thead>
              <tr>
                <th scope="col">Learner</th>
                <th scope="col">Company</th>
                <th scope="col" style={nowrap}>Issued</th>
                <th scope="col">Score</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="tq-sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id}>
                  <th scope="row">
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span>{c.user?.name || '—'}</span>
                      <span className="tq-li-detail" style={{ fontWeight: 400 }}>{c.user?.email}</span>
                    </span>
                  </th>
                  <td>{c.user?.organization?.name || '—'}</td>
                  <td style={nowrap}>{dayjs(c.issued_at).format('D MMM YYYY')}</td>
                  <td>{Number.isFinite(c.overall) ? `${Math.round(c.overall)}%` : '—'}</td>
                  <td>
                    <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {c.status === 'valid' ? (
                        <Pill tone="good">Valid</Pill>
                      ) : (
                        <Pill tone="bad">{c.revoked_at ? `Revoked ${dayjs(c.revoked_at).format('D MMM YYYY')}` : 'Revoked'}</Pill>
                      )}
                      {c.is_pilot && <Pill tone="info">Pilot</Pill>}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <span style={{ display: 'inline-flex', gap: 8, justifyContent: 'flex-end' }}>
                      <a className="tq-btn outline sm" href={`/verify/${encodeURIComponent(c.code)}`} target="_blank" rel="noreferrer" aria-label={`Verify ${c.user?.name || 'certificate'}'s certificate (opens in a new tab)`}>
                        Verify
                      </a>
                      {/* G-06: the server refuses the PDF of a revoked certificate */}
                      {c.status === 'valid' && (
                        <Button size="sm" icon="download" aria-label={`Download ${c.user?.name || 'the'} certificate`} onClick={() => downloadCertificate(c, message)}>
                          PDF
                        </Button>
                      )}
                      {c.status === 'valid' && product.canEdit && (
                        <Button kind="danger-outline" size="sm" disabled={revoke.isPending} aria-label={`Revoke ${c.user?.name || 'the'} certificate`} onClick={() => ask(c)}>
                          Revoke
                        </Button>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
