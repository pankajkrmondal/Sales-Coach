import { useEffect, useRef, useState } from 'react';
import { Button, Field, Pill, TextLink } from '../../../tq/ui.jsx';
import Icon from '../../../tq/icons.jsx';

/** Every product gets these two tracks in this phase. */
const TRACKS = [
  { key: 'product', name: 'Product knowledge', note: 'Built from the product’s website and documents.' },
  { key: 'sales', name: 'Sales', note: 'Sales skills for this product, built from the same material.' },
];

/** What the server can read (documents.service.js). */
const FILE_TYPES = ['.pdf', '.docx', '.pptx', '.txt', '.md', '.json'];
const MAX_MB = 15;

function fileProblem(file) {
  if (!FILE_TYPES.some((ext) => file.name.toLowerCase().endsWith(ext))) {
    return `${file.name} cannot be read. Use PDF, Word (.docx), PowerPoint (.pptx) or text.`;
  }
  return file.size > MAX_MB * 1024 * 1024 ? `${file.name} is larger than ${MAX_MB} MB.` : null;
}

/** Paths as typed, "/careers, /blog", as the list the API takes. */
const pathList = (text) => text.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

function validUrl(text) {
  try {
    const u = new URL(text);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

const EMPTY = { name: '', website_url: '', sitemap_url: '', exclude_paths: [] };

/**
 * The product form. One form for Add a product and for the Add step of a product that exists, so the two
 * always look and check the same.
 *
 * @param {Object} props
 * @param {Object} [props.product] - { name, website_url, sitemap_url, exclude_paths } when editing
 * @param {Array} [props.documents] - the documents it already has, each can be replaced or removed
 * @param {string} props.companies - the companies it is for, as text
 * @param {boolean} props.busy - saving: nothing can be changed
 * @param {boolean} [props.locked] - may be read, not changed
 * @param {boolean} [props.hasCourse] - there is a course: a new website address asks whether the website moved
 * @param {(values) => void} props.onSubmit - values: name, website_url, sitemap_url, exclude_paths[], documents[]
 *   (new files), texts[], replace[{id, file}], remove[id], and website_move ('same' | 'different') when asked
 * @param {(draft) => void} [props.onChange] - { name, website_url, documents, pasted } as typed so far
 */
export default function ProductForm({ product, documents = [], companies, busy, locked, hasCourse, submitLabel, busyLabel, cancel, error, help, onSubmit, onChange }) {
  const adding = !product;
  const start = product || EMPTY;
  const fileInput = useRef(null);
  const replaceInput = useRef(null);
  const [name, setName] = useState(start.name);
  const [website, setWebsite] = useState(start.website_url);
  const [files, setFiles] = useState([]);
  // What happens to each document it already has: undefined (kept), 'remove' or the File that replaces it
  const [changes, setChanges] = useState({});
  const [replacing, setReplacing] = useState(null);
  const [advanced, setAdvanced] = useState(Boolean(start.sitemap_url || start.exclude_paths.length));
  const [sitemap, setSitemap] = useState(start.sitemap_url);
  const [leaveOut, setLeaveOut] = useState(start.exclude_paths.join(', '));
  const [pasted, setPasted] = useState('');
  const [errors, setErrors] = useState({});
  const [over, setOver] = useState(false);
  // F-19 step 4: with a course, a new address is the same website moved (pages keep their lessons) or another one
  const [move, setMove] = useState('same');
  const off = busy || locked;
  const asksMove = Boolean(hasCourse && !adding && start.website_url && website.trim() && website.trim() !== start.website_url);

  useEffect(() => {
    onChange?.({ name, website_url: website, documents: files.length, pasted: Boolean(pasted.trim()) });
  }, [onChange, name, website, files, pasted]);

  const setChange = (id, change) => setChanges((c) => ({ ...c, [id]: change }));
  const changed =
    adding ||
    name.trim() !== start.name ||
    website.trim() !== start.website_url ||
    sitemap.trim() !== start.sitemap_url ||
    pathList(leaveOut).join() !== start.exclude_paths.join() ||
    files.length > 0 ||
    Boolean(pasted.trim()) ||
    documents.some((d) => changes[d.id]);

  const addFiles = (list) => {
    if (off) return;
    const picked = Array.from(list).filter((f) => !files.some((x) => x.name === f.name));
    const problems = picked.map(fileProblem);
    setFiles((current) => [...current, ...picked.filter((_, i) => !problems[i])]);
    setErrors((e) => ({ ...e, files: problems.filter(Boolean).join(' ') }));
  };
  const chooseReplacement = (file) => {
    if (!file) return;
    const problem = fileProblem(file);
    if (!problem) setChange(replacing, file);
    setErrors((e) => ({ ...e, files: problem || '' }));
  };

  const submit = (e) => {
    e.preventDefault();
    if (off || !changed) return;
    const site = website.trim();
    const map = sitemap.trim();
    const kept = documents.filter((d) => changes[d.id] !== 'remove');
    const next = {};
    if (name.trim().length < 2) next.name = 'Enter the product name.';
    if (site && !validUrl(site)) next.website = 'Enter a full address, starting with https://';
    if (map && !validUrl(map)) next.sitemap = 'Enter a full address, starting with https://';
    if (!site && !map && !files.length && !kept.length && !pasted.trim()) {
      next.sources = adding
        ? 'Add the website, a document or pasted text, so the AI has something to read.'
        : 'Keep the website, a document or pasted text, so the AI has something to read.';
    }
    setErrors(next);
    if (next.sitemap) setAdvanced(true);
    if (Object.keys(next).length) return;
    onSubmit({
      name: name.trim(),
      website_url: site,
      sitemap_url: map,
      exclude_paths: pathList(leaveOut),
      documents: files,
      texts: pasted.trim() ? [{ title: 'Pasted text', content: pasted.trim() }] : [],
      replace: documents.filter((d) => changes[d.id] instanceof File).map((d) => ({ id: d.id, file: changes[d.id] })),
      remove: documents.filter((d) => changes[d.id] === 'remove').map((d) => d.id),
      ...(asksMove ? { website_move: move } : {}),
    });
  };

  return (
    <form className="tq-card" style={{ flex: '3 1 520px', padding: 28, gap: 20 }} onSubmit={submit} noValidate aria-busy={busy}>
      <fieldset disabled={off} style={{ border: 0, margin: 0, padding: 0, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Field label="Product name" htmlFor="pname" error={errors.name}>
          <input id="pname" className="tq-input" type="text" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} autoFocus={adding} />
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

        {asksMove && (
          <fieldset className="tq-group">
            <legend>Is this the same website?</legend>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                ['same', 'The same website at a new address', 'Pages that only moved keep their lessons. Only pages whose text changed wait for your approval.'],
                ['different', 'A different website', 'Every page will need review and may use AI credit.'],
              ].map(([key, label, note]) => (
                <label key={key} className={`tq-choice${move === key ? ' on' : ''}`}>
                  <input type="radio" name="pmove" value={key} checked={move === key} onChange={() => setMove(key)} />
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontWeight: 600 }}>{label}</span>
                    <span className="tq-li-detail">{note}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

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
              accept={FILE_TYPES.join(',')}
              hidden
              aria-label="Choose files"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
          <input
            ref={replaceInput}
            type="file"
            accept={FILE_TYPES.join(',')}
            hidden
            aria-label="Choose the new file"
            onChange={(e) => {
              chooseReplacement(e.target.files[0]);
              e.target.value = '';
            }}
          />
          {(documents.length > 0 || files.length > 0) && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {documents.map((d) => {
                const change = changes[d.id];
                return (
                  <span key={d.id} className="tq-tag">
                    <Icon name="file" size={14} />
                    {change === 'remove' ? <s>{d.title}</s> : d.title}
                    {change && <span className="tq-muted">{change === 'remove' ? 'will be removed' : `will become ${change.name}`}</span>}
                    {locked ? null : change ? (
                      <TextLink onClick={() => setChange(d.id, undefined)} aria-label={`Undo the change to ${d.title}`}>
                        Undo
                      </TextLink>
                    ) : (
                      <>
                        <TextLink
                          aria-label={`Replace ${d.title}`}
                          onClick={() => {
                            setReplacing(d.id);
                            replaceInput.current?.click();
                          }}
                        >
                          Replace
                        </TextLink>
                        <button type="button" aria-label={`Remove ${d.title}`} onClick={() => setChange(d.id, 'remove')}>
                          ×
                        </button>
                      </>
                    )}
                  </span>
                );
              })}
              {files.map((f) => (
                <span key={f.name} className="tq-tag">
                  <Icon name="file" size={14} />
                  {f.name}
                  <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((list) => list.filter((x) => x !== f))}>
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          {errors.files && (
            <p className="tq-error" role="alert">
              {errors.files}
            </p>
          )}
        </div>

        <fieldset className="tq-group">
          <legend>Its tracks</legend>
          <div className="tq-grid2" style={{ gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', alignItems: 'stretch' }}>
            {TRACKS.map((t) => (
              <label key={t.key} className="tq-choice on" style={{ cursor: 'default' }}>
                <input type="checkbox" checked disabled readOnly />
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontWeight: 600 }}>
                    {t.name}
                    <Pill sm>Always included</Pill>
                  </span>
                  <span className="tq-li-detail">{t.note}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <button type="button" className="tq-disclosure" aria-expanded={advanced} aria-controls="advanced" onClick={() => setAdvanced((v) => !v)}>
          Advanced: sitemap, pages to leave out, pasted text
          <Icon name="chevron" />
        </button>
        {advanced && (
          <div id="advanced" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <Field label="Sitemap" optional htmlFor="psitemap" help="Only if some pages are not linked from the home page." error={errors.sitemap}>
              <input id="psitemap" className="tq-input" type="url" placeholder="https://example.com/sitemap.xml" value={sitemap} onChange={(e) => setSitemap(e.target.value)} />
            </Field>
            <Field label="Pages to leave out" optional htmlFor="pleave" help="Parts of the address, separated by commas. For example: /careers, /blog">
              <input id="pleave" className="tq-input" type="text" value={leaveOut} onChange={(e) => setLeaveOut(e.target.value)} />
            </Field>
            <Field label="Pasted text" optional htmlFor="ppaste" help="Anything not on the website or in a document, such as notes from the product team.">
              <textarea id="ppaste" className="tq-textarea" rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} />
            </Field>
          </div>
        )}

        {companies && (
          <p className="tq-p">
            This course is for <strong>{companies}</strong>. {adding ? 'You can give it to other companies at Go live.' : 'You can change this at Go live.'}
          </p>
        )}
      </fieldset>

      {!locked && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {(error || errors.sources) && (
            <p className="tq-error" role="alert">
              {error || errors.sources}
            </p>
          )}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Button kind="primary" type="submit" arrow={adding} disabled={busy || !changed}>
              {busy ? busyLabel : submitLabel}
            </Button>
            <Button onClick={cancel} disabled={busy}>
              Cancel
            </Button>
          </div>
          <p className="tq-help" role="status">
            {help}
          </p>
        </div>
      )}
    </form>
  );
}
