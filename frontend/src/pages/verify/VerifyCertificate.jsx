import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import api, { errorMessage } from '../../services/api.js';
import { Brand } from '../../components/ui.jsx';
import { Card, Empty, Explain, Failed, IconTile, Loading } from '../../tq/ui.jsx';
import usePageTitle from '../../tq/usePageTitle.js';

/** Public page opened by the certificate's QR code. */
export default function VerifyCertificate() {
  usePageTitle('Certificate check');
  const { code } = useParams();
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['verify', code],
    queryFn: () => api.get(`/verify/${encodeURIComponent(code)}`).then((r) => r.data.certificate),
    retry: false,
  });
  const valid = data?.status === 'valid';
  const unknown = [400, 404].includes(error?.response?.status);

  return (
    <main className="mw-center-screen mw-glow tq tq-themed">
      <div className="mw-verify">
        <Brand to="/" sub="Certificate check" />
        <Card>
          {isLoading && <Loading>Checking the certificate</Loading>}
          {unknown && <Empty title="Certificate not found">Check the code and try again.</Empty>}
          {error && !unknown && (
            <Failed title="The certificate could not be checked" onRetry={refetch} retrying={isFetching}>{errorMessage(error)}</Failed>
          )}
          {data && (
            <>
              <div className="tq-titlerow">
                <IconTile icon={valid ? 'check' : 'close'} tone={valid ? 'done' : 'grey'} size={36} />
                <h1 className="tq-h2">{valid ? 'Valid certificate' : 'This certificate has been revoked'}</h1>
              </div>
              <dl className="tq-dl">
                <div><dt>Name</dt><dd>{data.learnerName}</dd></div>
                <div><dt>Certificate</dt><dd>{data.title}</dd></div>
                <div><dt>Program</dt><dd>{data.program}</dd></div>
                <div><dt>Issued</dt><dd>{dayjs(data.issuedAt).format('DD MMM YYYY')}</dd></div>
                {data.pilot && <div><dt>Type</dt><dd>Pilot certificate<Explain term="pilot" /></dd></div>}
              </dl>
            </>
          )}
        </Card>
      </div>
    </main>
  );
}
