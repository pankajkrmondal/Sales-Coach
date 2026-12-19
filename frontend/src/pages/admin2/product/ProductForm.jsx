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

/** Paths as typed, "/careers, /blog", as the list the API takes. Competitors are typed the same way. */
const pathList = (text) => text.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

/** F-21: what the AI knows about the product (products.settings.facts), as the API takes it (routes/index.js settingsBody). */
const FACT_LIMITS = { summary: 2000, pricing: 3000, competitors: 20, competitor: 100 };
const toFacts = (f) => ({
  buyer_summary: (f?.buyer_summary || '').trim(),
  pricing_rule: (f?.pricing_rule || '').trim(),
  top_competitors: (Array.isArray(f?.top_competitors) ? f.top_competitors : []).map((c) => String(c).trim()).filter(Boolean),
});
const hasFacts = (f) => Boolean(f.buyer_summary || f.pricing_rule || f.top_competitors.length);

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
 * @param {Object} [props.facts] - { buyer_summary, pricing_rule, top_competitors[] } as saved (or from the product's data file)
 * @param {Array} [props.documents] - the documents it already has, each can be replaced or removed
 * @param {string} props.companies - the companies it is for, as text
 * @param {boolean} props.busy - saving: nothing can be changed
 * @param {boolean} [props.locked] - may be read, not changed
 * @param {boolean} [props.hasCourse] - there is a course: a new website address asks whether the website moved
 * @param {(values) => void} props.onSubmit - values: name, website_url, sitemap_url, exclude_paths[], documents[]
 *   (new files), texts[], replace[{id, file}], remove[id], website_move ('same' | 'different') when asked, and
 *   facts { buyer_summary, pricing_rule, top_competitors[] } only when they changed (on Add: only when typed)
 * @param {(draft) => void} [props.onChange] - { name, website_url, documents, pasted } as typed so far
 */
export default function ProductForm({ product, facts, documents = [], companies, busy, locked, hasCourse, submitLabel, busyLabel, cancel, error, help, onSubmit, onChange }) {
  const adding = !product;
  const start = product || EMPTY;
  const startFacts = toFacts(facts);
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
  const [summary, setSummary] = useState(startFacts.buyer_summary);
  const [pricing, setPricing] = useState(startFacts.pricing_rule);
  const [competitors, setCompetitors] = useState(startFacts.top_competitors.join(', '));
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
  const factsNow = toFacts({ buyer_summary: summary, pricing_rule: pricing, top_competitors: pathList(competitors) });
  const factsChanged = adding ? hasFacts(factsNow) : JSON.stringify(factsNow) !== JSON.stringify(startFacts);
  const changed =
    adding ||
    factsChanged ||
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
    if (factsNow.buyer_summary.length > FACT_LIMITS.summary) next.summary = `Use ${FACT_LIMITS.summary} characters or fewer.`;
    if (factsNow.pricing_rule.length > FACT_LIMITS.pricing) next.pricing = `Use ${FACT_LIMITS.pricing} characters or fewer.`;
    if (factsNow.top_competitors.length > FACT_LIMITS.competitors) next.competitors = `Up to ${FACT_LIMITS.competitors} competitors.`;
    else if (factsNow.top_competitors.some((c) => c.length > FACT_LIMITS.competitor)) next.competitors = `Each name has up to ${FACT_LIMITS.competitor} characters.`;
    setErrors(next);
    if (next.sitemap || next.summary || next.pricing || next.competitors) setAdvanced(true);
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
      ...(factsChanged ? { facts: factsNow } : {}),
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
          Advanced: sitemap, pages to leave out, pasted text, what the AI knows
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

            <fieldset className="tq-group" aria-describedby="pfacts-note">
              <legend>What the AI knows</legend>
              <p id="pfacts-note" className="tq-li-detail" style={{ margin: 0 }}>
                {hasCourse && !adding
                  ? 'The AI buyer and the scoring use this straight away. Lessons already written keep their text.'
                  : 'Used when the AI writes the lessons, quizzes and objections, and by the AI buyer and the scoring.'}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 12 }}>
                <Field label="What the product is" optional htmlFor="pfsummary" help="One or two sentences, as a buyer would hear it." error={errors.summary}>
                  <textarea
                    id="pfsummary"
                    className="tq-textarea"
                    rows={2}
                    maxLength={FACT_LIMITS.summary}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    aria-invalid={!!errors.summary}
                  />
                </Field>
                <Field
                  label="Pricing rule"
                  optional
                  htmlFor="pfpricing"
                  help="The exact prices, plans, trial and minimums a salesperson may quote. The AI never states other prices or discounts."
                  error={errors.pricing}
                >
                  <textarea
                    id="pfpricing"
                    className="tq-textarea"
                    rows={3}
                    maxLength={FACT_LIMITS.pricing}
                    value={pricing}
                    onChange={(e) => setPricing(e.target.value)}
                    aria-invalid={!!errors.pricing}
                  />
                </Field>
                <Field
                  label="Top competitors"
                  optional
                  htmlFor="pfcompetitors"
                  help="Separated by commas. Only these get comparison lessons and competitor objections."
                  error={errors.competitors}
                >
                  <input
                    id="pfcompetitors"
                    className="tq-input"
                    type="text"
                    value={competitors}
                    onChange={(e) => setCompetitors(e.target.value)}
                    aria-invalid={!!errors.competitors}
                  />
                </Field>
              </div>
            </fieldset>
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
