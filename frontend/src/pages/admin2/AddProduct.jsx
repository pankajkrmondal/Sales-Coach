import { useRef, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { App } from 'antd';
import { PageHead, Crumbs, Field, Button } from '../../tq/ui.jsx';
import { addProduct } from '../../services/addProduct.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Icon from '../../tq/icons.jsx';
import api from '../../services/api.js';
import { ROLES } from '../../constants/roles.js';
import './AddProduct.css';

function validUrl(text) {
  try {
    const u = new URL(text);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function AddProduct() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { user } = useAuth();
  const fileInput = useRef(null);

  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [files, setFiles] = useState([]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [sitemap, setSitemap] = useState('');
  const [excludePaths, setExcludePaths] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [selectedCompanies, setSelectedCompanies] = useState([]);
  const [errors, setErrors] = useState({});
  const [stage, setStage] = useState(null);

  const isSuper = user.role === ROLES.SUPER_ADMIN;

  // Fetch companies for Super Admin
  const { data: companies = [] } = useQuery({
    queryKey: ['admin-companies'],
    queryFn: () => api.get('/admin/companies').then((r) => r.data.companies || []),
    enabled: isSuper,
  });

  const otherCompanies = useMemo(() => companies.filter((c) => !c.owner), [companies]);

  const addFiles = (list) => {
    const newFileNames = new Set(files.map((f) => f.name));
    const newFiles = Array.from(list).filter((f) => !newFileNames.has(f.name));
    setFiles((current) => [...current, ...newFiles]);
  };

  const submit = async (e) => {
    e.preventDefault();

    // Validate
    const next = {};
    if (!name.trim()) {
      next.name = 'Enter the product name.';
    }
    if (website.trim() && !validUrl(website.trim())) {
      next.website = 'Enter a full address, starting with https://';
    }
    if (!website.trim() && files.length === 0 && !pastedText.trim()) {
      next.sources = 'Add the website, a document or pasted text, so the AI has something to read.';
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    // Build payload
    const payload = {
      name: name.trim(),
      website_url: website.trim() || null,
      sitemap_url: sitemap.trim() || null,
      exclude_paths: excludePaths.trim() || null,
      documents: files, // Array of File objects
      texts: pastedText.trim() ? [{ title: 'Pasted text', content: pastedText }] : [],
      organizationIds: isSuper ? selectedCompanies : [],
    };

    mutation.mutate(payload);
  };

  const mutation = useMutation({
    mutationFn: async (payload) => {
      return addProduct(payload, {
        onProgress: (stage) => setStage(stage),
      });
    },
    onSuccess: ({ product, problems }) => {
      if (problems.length) {
        message.warning({
          content: `${product.name} added, with problems: ${problems.join('; ')}`,
          duration: 10,
        });
      } else {
        message.success(`${product.name} added. Reading its sources now.`);
      }
      navigate(`/admin/products/${product.id}`);
    },
    onError: (error) => {
      message.error(`Failed to add product: ${error.message}`);
    },
  });

  return (
    <>
      <PageHead
        crumbs={<Crumbs items={[{ label: 'Products', to: '/admin/products' }, { label: 'Add a product' }]} />}
        title="Add a product"
        lead="Tell us where the product information is. We build the training from it, and nothing reaches learners until you approve it."
      />

      <div className="tq-wrap">
        <form className="tq-form-card" onSubmit={submit} noValidate>
          {stage && (
            <div className="tq-progress">
              <div className="tq-progress-bar">
                <div className="tq-progress-fill" />
              </div>
              <p className="tq-progress-text">{stage}</p>
            </div>
          )}

          <Field label="Product name" htmlFor="pname" error={errors.name}>
            <input
              id="pname"
              className="tq-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!!errors.name}
              autoFocus
              disabled={mutation.isPending}
            />
          </Field>

          <Field
            label="Website"
            htmlFor="psite"
            help="We read every page of the website. Careers, blog and legal pages are left out on their own."
            error={errors.website}
            optional
          >
            <input
              id="psite"
              className="tq-input"
              type="url"
              placeholder="https://"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              aria-invalid={!!errors.website}
              disabled={mutation.isPending}
            />
          </Field>

          <Field label="Documents" htmlFor="pdocs" optional>
            <div className="tq-upload-area">
              <div
                className="tq-upload-zone"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  addFiles(e.dataTransfer.files);
                }}
              >
                <Icon name="upload" size={32} stroke="#5B5773" />
                <div>
                  <p className="tq-upload-label">Drag and drop documents here or</p>
                  <button
                    type="button"
                    className="tq-linkbtn"
                    onClick={() => fileInput.current?.click()}
                    disabled={mutation.isPending}
                  >
                    select files
                  </button>
                </div>
              </div>
              <input
                ref={fileInput}
                type="file"
                multiple
                onChange={(e) => addFiles(e.target.files || [])}
                style={{ display: 'none' }}
              />
            </div>
            {files.length > 0 && (
              <div className="tq-file-list">
                {files.map((file, idx) => (
                  <div key={`${file.name}-${idx}`} className="tq-file-item">
                    <Icon name="file" size={16} />
                    <span>{file.name}</span>
                    <button
                      type="button"
                      className="tq-file-remove"
                      onClick={() => setFiles((f) => f.filter((_, i) => i !== idx))}
                      disabled={mutation.isPending}
                      title="Remove file"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Field>

          {errors.sources && (
            <div className="tq-error" role="alert">
              {errors.sources}
            </div>
          )}

          <div className="tq-collapsible">
            <button
              type="button"
              className="tq-collapsible-trigger"
              onClick={() => setShowAdvanced(!showAdvanced)}
              disabled={mutation.isPending}
            >
              <Icon name={showAdvanced ? 'down' : 'right'} size={16} />
              Advanced
            </button>

            {showAdvanced && (
              <div className="tq-collapsible-content">
                <Field label="Sitemap URL" htmlFor="psitemap" optional>
                  <input
                    id="psitemap"
                    className="tq-input"
                    type="url"
                    placeholder="https://"
                    value={sitemap}
                    onChange={(e) => setSitemap(e.target.value)}
                    disabled={mutation.isPending}
                  />
                </Field>

                <Field label="Pages to leave out" htmlFor="pexclude" optional>
                  <textarea
                    id="pexclude"
                    className="tq-input"
                    placeholder="One URL per line"
                    value={excludePaths}
                    onChange={(e) => setExcludePaths(e.target.value)}
                    rows={3}
                    disabled={mutation.isPending}
                  />
                </Field>

                <Field label="Pasted text" htmlFor="ppasted" optional>
                  <textarea
                    id="ppasted"
                    className="tq-input"
                    placeholder="Paste any text you want the AI to read"
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    rows={4}
                    disabled={mutation.isPending}
                  />
                </Field>

                {isSuper && otherCompanies.length > 0 && (
                  <Field label="Companies" htmlFor="pcompanies" optional>
                    <div className="tq-company-select">
                      {otherCompanies.map((company) => (
                        <label key={company.id} className="tq-checkbox">
                          <input
                            type="checkbox"
                            checked={selectedCompanies.includes(company.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedCompanies((c) => [...c, company.id]);
                              } else {
                                setSelectedCompanies((c) => c.filter((id) => id !== company.id));
                              }
                            }}
                            disabled={mutation.isPending}
                          />
                          <span>{company.name}</span>
                        </label>
                      ))}
                    </div>
                  </Field>
                )}
              </div>
            )}
          </div>

          <div className="tq-form-actions">
            <Button
              kind="primary"
              type="submit"
              arrow
              disabled={mutation.isPending}
            >
              Build the training
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
