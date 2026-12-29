import { useEffect, useMemo, useState } from 'react';
import { App } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../../../services/api.js';
import { Button, Card, Field } from '../../../tq/ui.jsx';
import { same } from './course/shared.js';
import { lines } from './buyers/setup.js';

const MAX_PAGES = 2000; // as the server (routes/index.js settingsBody)
const paths = (text) => text.split(/[\n,]/).map((p) => p.trim()).filter(Boolean);

/** What is saved, as the form shows it. No saved way of reading = page source only (websiteSync.service.js). */
function fromSettings({ website, course } = {}) {
  return {
    fetch_mode: website?.fetch_mode || 'http',
    max_pages: String(website?.max_pages || 300),
    target_modules: course?.target_modules || '10 to 15',
    lessons_per_module: course?.lessons_per_module || '3 to 5',
    comparison_path: course?.comparison_path || '',
    exclude_paths: (course?.exclude_paths || []).join(', '),
    suggested_outline: (course?.suggested_outline || []).join('\n'),
  };
}
const websiteOf = (v) => ({ fetch_mode: v.fetch_mode, max_pages: Number(v.max_pages) });
const courseOf = (v) => ({
  target_modules: v.target_modules.trim(),
  lessons_per_module: v.lessons_per_module.trim(),
  comparison_path: v.comparison_path.trim() || null,
  exclude_paths: paths(v.exclude_paths),
  suggested_outline: lines(v.suggested_outline),
});

function check(v, { website, course }) {
  const errors = {};
  if (website) {
    const n = Number(v.max_pages);
    if (!Number.isInteger(n) || n < 1 || n > MAX_PAGES) errors.max_pages = `Give a whole number from 1 to ${MAX_PAGES}.`;
  }
  if (course) {
    if (!v.target_modules.trim()) errors.target_modules = 'Say how many, for example 10 to 15.';
    if (!v.lessons_per_module.trim()) errors.lessons_per_module = 'Say how many, for example 3 to 5.';
    const left = paths(v.exclude_paths);
    if (left.length > 100 || left.some((p) => p.length > 200)) errors.exclude_paths = 'Up to 100 pages, each up to 200 characters.';
    const topics = lines(v.suggested_outline);
    if (topics.length > 30 || topics.some((t) => t.length > 300)) errors.suggested_outline = 'Up to 30 modules, each up to 300 characters.';
  }
  return errors;
}

/**
 * 6B: how the AI reads the website and plans the course (PUT /admin/products/:id/settings, keys website and course).
 * The server reads the course part only when it writes the plan, so it can change until then.
 */
export default function BuildSettings({ product, setup, hasCourse, goTo }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const saved = JSON.stringify(fromSettings(setup.settings));
  const initial = useMemo(() => JSON.parse(saved), [saved]); // by value: a refetch must not reset what is being typed
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState({});
  useEffect(() => setV(initial), [initial]);

  const website = !!setup.product.website_url;
  const planning = product.busy && product.stage === 'planning';
  const course = !hasCourse && !planning;

  const save = useMutation({
    mutationFn: (body) => api.put(`/admin/products/${product.id}/settings`, body),
    onSuccess: () => {
      message.success('Saved.');
      return queryClient.invalidateQueries({ queryKey: ['product-setup', product.id] });
    },
  });

  if (!product.canEdit || (!website && hasCourse)) return null;

  const body = {
    ...(website && !same(websiteOf(v), websiteOf(initial)) ? { website: websiteOf(v) } : {}),
    ...(course && !same(courseOf(v), courseOf(initial)) ? { course: courseOf(v) } : {}),
  };
  const changed = Object.keys(body).length > 0;
  const submit = (e) => {
    e.preventDefault();
    const found = check(v, { website, course });
    setErrors(found);
    if (!Object.keys(found).length && changed) save.mutate(body);
  };
  const set = (name, value) => {
    setV((cur) => ({ ...cur, [name]: value }));
    setErrors((cur) => ({ ...cur, [name]: undefined }));
  };
  const control = (name) => ({ id: `bs-${name}`, value: v[name], onChange: (e) => set(name, e.target.value), disabled: save.isPending });
  const field = (name) => ({ htmlFor: `bs-${name}`, error: errors[name] });
  const third = { flex: '1 1 200px' };

  return (
    <Card
      title="Reading and course plan"
      size="md"
      className="p24"
      aria-labelledby="build-settings-h"
      headAlign="center"
      extra={
        <Button size="sm" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} the settings for reading and the course plan`} onClick={() => setOpen((o) => !o)}>
          {open ? 'Hide settings' : 'Show settings'}
        </Button>
      }
    >
      <p className="tq-small">How the AI reads the website and plans the course. The standard settings suit most products.</p>
      {open && (
        <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {website && (
            <fieldset className="tq-group">
              <legend>Reading the website</legend>
              <p className="tq-help">Used the next time the website is read. Demo pages with made-up numbers belong in "Pages to leave out" above.</p>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                <Field label="How pages are read" {...field('fetch_mode')} help="Use the browser when pages come out empty." style={{ flex: '2 1 280px' }}>
                  <select className="tq-select" {...control('fetch_mode')}>
                    <option value="auto">Automatic (recommended)</option>
                    <option value="http">Page source only (fastest)</option>
                    <option value="browser">Always in a browser (slower)</option>
                  </select>
                </Field>
                <Field label="Most pages to read" {...field('max_pages')} help="Counts only when there is no sitemap." style={third}>
                  <input className="tq-input" type="number" min={1} max={MAX_PAGES} {...control('max_pages')} />
                </Field>
              </div>
            </fieldset>
          )}

          {course ? (
            <fieldset className="tq-group">
              <legend>Planning the course</legend>
              <p className="tq-help">Used when the AI writes the course plan. You still change and approve the plan.</p>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                <Field label="Modules" {...field('target_modules')} style={third}>
                  <input className="tq-input" maxLength={20} {...control('target_modules')} />
                </Field>
                <Field label="Lessons in a module" {...field('lessons_per_module')} style={third}>
                  <input className="tq-input" maxLength={20} {...control('lessons_per_module')} />
                </Field>
              </div>
              <Field label="Modules you want" optional {...field('suggested_outline')} help="One per line. The AI follows them where the material supports it.">
                <textarea className="tq-textarea" rows={5} {...control('suggested_outline')} />
              </Field>
              <Field label="Pages to keep out of the course" optional {...field('exclude_paths')} help="Separated by commas. They are still read, but no lesson is written from them.">
                <input className="tq-input" {...control('exclude_paths')} />
              </Field>
              <Field label="Where the comparison pages are" optional {...field('comparison_path')} help="For example: /comparisons/. Only top competitors are used.">
                <input className="tq-input" maxLength={200} {...control('comparison_path')} />
              </Field>
            </fieldset>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
              <p className="tq-small">
                {planning ? 'The AI is writing the course plan now, so its settings can no longer change. You can edit the plan when it is ready.' : 'The course plan is already written. Change its modules and lessons in the course.'}
              </p>
              {!planning && <Button size="sm" onClick={() => goTo('course')}>Open the course</Button>}
            </div>
          )}

          {save.isError && (
            <p className="tq-error" role="alert">
              {errorMessage(save.error)}
            </p>
          )}
          {(website || course) && (
            <div>
              <Button type="submit" loading={save.isPending} disabled={!changed}>
                Save these settings
              </Button>
            </div>
          )}
        </form>
      )}
    </Card>
  );
}
