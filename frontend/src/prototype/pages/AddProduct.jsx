import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { App } from 'antd';
import { useProto, productIdFor } from '../store.jsx';
import { BetaTag, Button, Crumbs, Field, PageHead, Pill, cx } from '../ui.jsx';
import Icon from '../icons.jsx';

const NEXT = [
  ['Add', 'you, now', 'Name, website and documents.'],
  ['Build', 'AI, on its own', 'Reads your material and drafts the course plan for you to approve.'],
  ['Review', 'subject expert', 'One checklist. Approve a module at a time.'],
  ['Go live', 'you', 'Set the pass marks, choose who learns it, invite them.'],
];

/** "Pick its tracks" on the TTrackSetup board. The first two are built for every product today. */
const TRACKS = [
  { key: 'product', name: 'Product knowledge', note: 'Built from the product’s website and documents.', tag: 'Ticked by default' },
  { key: 'sales', name: 'Sales', note: 'Built from the product’s sources and your sales playbook.' },
  { key: 'support', name: 'Customer support', note: 'Built from your support guides and common issues.', beta: true },
  { key: 'onboarding', name: 'Customer onboarding', note: 'For the product’s own customers. Later phase.', beta: true },
];

function validUrl(text) {
  try {
    const u = new URL(text);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Add a product: the AdminAdd board. */
export default function AddProduct() {
  const { state, act } = useProto();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const fileInput = useRef(null);
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [files, setFiles] = useState([]);
  const [advanced, setAdvanced] = useState(false);
  const [sitemap, setSitemap] = useState('');
  const [leaveOut, setLeaveOut] = useState('');
  const [pasted, setPasted] = useState('');
  const [companies, setCompanies] = useState([]);
  const [tracks, setTracks] = useState(['product', 'sales']);
  const [attach, setAttach] = useState('');
  const library = state.library.filter((t) => t.status === 'live' || t.status === 'template');
  const [errors, setErrors] = useState({});
  const [over, setOver] = useState(false);
  const otherCompanies = state.companies.filter((c) => !c.owner);

  const addFiles = (list) => setFiles((current) => [...current, ...Array.from(list).map((f) => f.name).filter((n) => !current.includes(n))]);

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (!name.trim()) next.name = 'Enter the product name.';
    if (website.trim() && !validUrl(website.trim())) next.website = 'Enter a full address, starting with https://';
    if (!website.trim() && files.length === 0 && !pasted.trim()) next.sources = 'Add the website, a document or pasted text, so the AI has something to read.';
    if (!tracks.length && !attach) next.tracks = 'Pick at least one track.';
    setErrors(next);
    if (Object.keys(next).length) return;
    const clean = name.trim();
    const id = productIdFor(clean);
    act('PRODUCT_ADD', {
      id,
      name: clean,
      website: website.trim(),
      documents: [...files, ...(pasted.trim() ? ['Pasted text'] : [])],
      companies: ['internal', ...companies],
      // In the board's order, whatever order they were ticked in
      tracks: TRACKS.map((t) => t.key).filter((k) => tracks.includes(k)),
      attach: attach || undefined,
    });
    message.success(`${clean} added. The AI is reading it now.`);
    navigate(`/prototype/admin/products/${id}?view=build`);
  };

  return (
    <>
      <PageHead
        crumbs={<Crumbs items={[{ label: 'Products', to: '/prototype/admin/products' }, { label: 'Add a product' }]} />}
        title="Add a product"
        lead="Tell us where the product information is. We build the training from it, and nothing reaches learners until you approve it."
      />

      <div className="tq-wrap">
        <form className="tq-card" style={{ flex: '3 1 520px', padding: 28, gap: 20 }} onSubmit={submit} noValidate>
          <Field label="Product name" htmlFor="pname" error={errors.name}>
            <input id="pname" className="tq-input" type="text" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} autoFocus />
          </Field>

          <Field
            label="Website"
            htmlFor="psite"
            help="We read every page of the website. Careers, blog and legal pages are left out on their own."
            error={errors.website}
          >
            <input
              id="psite"
              className="tq-input"
              type="url"
              placeholder="https://"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              aria-invalid={!!errors.website}
            />
          </Field>

          <div className="tq-field">
            <span className="tq-label">
              Documents <span style={{ fontWeight: 400, color: '#5B5773' }}>(optional)</span>
            </span>
            <div
              className={`tq-drop${over ? ' over' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                addFiles(e.dataTransfer.files);
              }}
            >
              <Icon name="upload" size={28} stroke="#4F2FB8" />
              <span style={{ fontSize: 15, fontWeight: 600 }}>Drop brochures, price lists, sales decks or manuals</span>
              <span className="tq-li-detail">PDF, Word, PowerPoint or text, up to 15 MB each</span>
              <Button onClick={() => fileInput.current?.click()}>Choose files</Button>
              <input
                ref={fileInput}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt"
                hidden
                aria-label="Choose files"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>
            {files.length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {files.map((f) => (
                  <span key={f} className="tq-tag">
                    <Icon name="file" size={14} />
                    {f}
                    <button type="button" aria-label={`Remove ${f}`} onClick={() => setFiles((list) => list.filter((x) => x !== f))}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <fieldset className="tq-group">
            <legend>Pick its tracks</legend>
            <div className="tq-grid2" style={{ gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', alignItems: 'stretch' }}>
              {TRACKS.map((t) => (
                <label key={t.key} className={cx('tq-choice', tracks.includes(t.key) && 'on')}>
                  <input type="checkbox" checked={tracks.includes(t.key)} onChange={(e) => setTracks((list) => (e.target.checked ? [...list, t.key] : list.filter((x) => x !== t.key)))} />
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontWeight: 600 }}>
                      {t.name}
                      {t.tag && <Pill sm>{t.tag}</Pill>}
                      {t.beta && <BetaTag />}
                    </span>
                    <span className="tq-li-detail">{t.note}</span>
                  </span>
                </label>
              ))}
            </div>
            <Field
              label={
                <>
                  Or attach a track from the library <BetaTag />
                </>
              }
              htmlFor="pattach"
            >
              <select id="pattach" className="tq-select" value={attach} onChange={(e) => setAttach(e.target.value)}>
                <option value="">None</option>
                {library.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            {errors.tracks && (
              <p className="tq-error" role="alert">
                {errors.tracks}
              </p>
            )}
          </fieldset>

          <button type="button" className="tq-disclosure" aria-expanded={advanced} aria-controls="advanced" onClick={() => setAdvanced((v) => !v)}>
            Advanced: sitemap, pages to leave out, pasted text
            <Icon name="chevron" />
          </button>
          {advanced && (
            <div id="advanced" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <Field label="Sitemap" optional htmlFor="psitemap" help="Only if some pages are not linked from the home page.">
                <input id="psitemap" className="tq-input" type="url" placeholder="https://example.com/sitemap.xml" value={sitemap} onChange={(e) => setSitemap(e.target.value)} />
              </Field>
              <Field label="Pages to leave out" optional htmlFor="pleave" help="Parts of the address, separated by commas. For example: /careers, /blog">
                <input id="pleave" className="tq-input" type="text" value={leaveOut} onChange={(e) => setLeaveOut(e.target.value)} />
              </Field>
              <Field label="Pasted text" optional htmlFor="ppaste" help="Anything not on the website or in a document, such as notes from the product team.">
                <textarea id="ppaste" className="tq-textarea" rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} />
              </Field>
              {otherCompanies.length > 0 && (
                <fieldset className="tq-field" style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend className="tq-label" style={{ padding: 0, marginBottom: 8 }}>
                    Companies that get this course <span style={{ fontWeight: 400, color: '#5B5773' }}>(you can change this at Go live)</span>
                  </legend>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {otherCompanies.map((c) => (
                      <label key={c.id} className="tq-tag" style={{ cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={companies.includes(c.id)}
                          onChange={(e) => setCompanies((list) => (e.target.checked ? [...list, c.id] : list.filter((x) => x !== c.id)))}
                          style={{ accentColor: '#4F2FB8' }}
                        />
                        {c.name}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {errors.sources && (
              <p className="tq-error" role="alert">
                {errors.sources}
              </p>
            )}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Button kind="primary" type="submit" arrow>
                Build the training
              </Button>
              <Button onClick={() => navigate('/prototype/admin/products')}>Cancel</Button>
            </div>
            <p className="tq-help">You can close this page. We email you when the course plan is ready for you.</p>
          </div>
        </form>

        <aside className="tq-card p24" style={{ flex: '1 1 280px' }}>
          <h2 className="tq-h2 md">What happens next</h2>
          <ol className="tq-vsteps">
            {NEXT.map(([title, who, text], idx) => (
              <li key={title}>
                <span className={`tq-dot ${idx === 0 ? 'current' : 'todo'}`}>{idx + 1}</span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>
                    {title} <span style={{ fontWeight: 400, color: '#5B5773' }}>· {who}</span>
                  </span>
                  <span style={{ fontSize: 13, lineHeight: 1.45, color: '#5B5773' }}>{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </>
  );
}
