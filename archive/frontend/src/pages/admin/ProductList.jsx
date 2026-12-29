/**
 * Admin → Products (doc 15, Phase 3; Sachin, 8 Dec): every product with the companies it
 * is assigned to and the date assigned, its status and course state, and "Add new product".
 * A row opens the product page.
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert, App, Button, Divider, Drawer, Empty, Form, Input, Select, Space, Table, Tag, Tooltip, Typography, Upload,
} from 'antd';
import { InboxOutlined, LockOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import api, { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { ORG_ADMIN_ROLES, ROLES } from '../../constants/roles.js';
import { useAdminProduct, useAdminProducts } from './AdminProduct.jsx';
import { ACCEPT, TextSourceFields } from './ProductsPanel.jsx';
import { useAdminPath } from './base.js';

export const COURSE_STATE = {
  no_course: { color: 'default', text: 'No course yet' },
  building: { color: 'gold', text: 'Being built' },
  partly_live: { color: 'blue', text: 'Partly live' },
  live: { color: 'green', text: 'Live' },
};

/** The product's step, as on the Admin Panel home: Build until a module is live, then Live. */
export function productStep(p) {
  const c = p.course || {};
  if (c.state === 'live' || c.state === 'partly_live') return { tag: 'Live', color: 'green', text: `${c.published} of ${c.modules} modules live` };
  if (c.state === 'building') return { tag: 'Build', color: 'blue', text: `${c.modules} modules planned` };
  return { tag: 'Add', color: 'default', text: 'No course yet' };
}

const emptyToNull = (v) => (v === '' || v === undefined ? null : v);
const day = (v) => dayjs(v).format('DD MMM YYYY');

/** Company tags with the date each was assigned. */
export function CompanyList({ companies }) {
  return (
    <Space direction="vertical" size={2}>
      {companies.map((c) => (
        <Space key={c.id} size={6} wrap>
          <Tag color={c.owner ? 'purple' : 'default'} style={{ marginInlineEnd: 0 }}>{c.name}</Tag>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {c.owner ? 'owner · ' : ''}{day(c.assigned_at)}
          </Typography.Text>
        </Space>
      ))}
    </Space>
  );
}

export function useCompanyOptions(enabled) {
  return useQuery({
    queryKey: ['admin-companies'],
    queryFn: () => api.get('/admin/companies').then((r) => r.data.companies),
    enabled,
  });
}

// ── Add new product ──────────────────────────────────────────────────

function NewProductDrawer({ open, onClose }) {
  const at = useAdminPath();
  const { message } = App.useApp();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setProductId } = useAdminProduct();
  const [form] = Form.useForm();
  const [files, setFiles] = useState([]);
  const [stage, setStage] = useState(null);
  const isSuper = user.role === ROLES.SUPER_ADMIN;
  const { data: companies } = useCompanyOptions(open && isSuper);
  const ownId = user.organization?.id;

  const close = () => {
    form.resetFields();
    setFiles([]);
    setStage(null);
    onClose();
  };

  const submit = useMutation({
    mutationFn: async (v) => {
      setStage('Adding the product');
      const { product } = (await api.post('/admin/products', {
        name: v.name,
        description: emptyToNull(v.description),
        website_url: emptyToNull(v.website_url),
        sitemap_url: emptyToNull(v.sitemap_url),
        ...(isSuper ? { organizationIds: v.organizationIds || [] } : {}),
      })).data;

      // Sources are stored first; the read step below indexes all of them in one go
      const problems = [];
      for (const [i, f] of files.entries()) {
        setStage(`Uploading ${f.name} (${i + 1} of ${files.length})`);
        const body = new FormData();
        body.append('file', f);
        body.append('deferIndex', '1');
        await api.post(`/admin/products/${product.id}/documents`, body, { timeout: 180_000 })
          .catch((err) => problems.push(`${f.name}: ${errorMessage(err)}`));
      }
      for (const t of v.texts || []) {
        setStage(`Adding ${t.title || 'pasted text'}`);
        await api.post(`/admin/products/${product.id}/text-sources`, { ...t, deferIndex: true })
          .catch((err) => problems.push(`${t.title || 'Pasted text'}: ${errorMessage(err)}`));
      }
      let reading = false;
      if (v.website_url || files.length > problems.length || (v.texts || []).length) {
        setStage('Starting “Read website and documents”');
        reading = await api.post(`/admin/products/${product.id}/onboarding/ingest`, {}).then(() => true)
          .catch((err) => {
            problems.push(`Read website and documents: ${errorMessage(err)}`);
            return false;
          });
      }
      return { product, problems, reading };
    },
    onSuccess: ({ product, problems, reading }) => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      queryClient.invalidateQueries({ queryKey: ['manager-programs'] });
      setProductId(product.id);
      if (problems.length) message.warning({ content: `${product.name} added, with problems: ${problems.join('; ')}`, duration: 10 });
      else message.success(reading ? `${product.name} added. Reading its sources now.` : `${product.name} added`);
      close();
      navigate(at(`/admin/products/${product.id}`));
    },
    onError: (err) => {
      setStage(null);
      message.error(errorMessage(err));
    },
  });

  return (
    <Drawer
      open={open}
      onClose={close}
      title="Add new product"
      width={640}
      destroyOnHidden
      maskClosable={!submit.isPending}
      extra={(
        <Button type="primary" loading={submit.isPending} onClick={() => form.submit()}>
          Add product
        </Button>
      )}
    >
      <Form form={form} layout="vertical" onFinish={(v) => submit.mutate(v)} disabled={submit.isPending}>
        <Typography.Title level={5}>1. Product</Typography.Title>
        <Form.Item name="name" label="Product name" rules={[{ required: true, min: 2, message: 'Enter the product name' }]}>
          <Input maxLength={200} placeholder="e.g. HR One" />
        </Form.Item>
        <Form.Item name="description" label="Short description">
          <Input.TextArea rows={2} maxLength={1000} showCount placeholder="What it is and who buys it" />
        </Form.Item>
        {isSuper ? (
          <Form.Item
            name="organizationIds"
            label="Assign to companies"
            extra="Their learners can then be enrolled in this product's course. Your own company owns the product and is always included."
          >
            <Select
              mode="multiple"
              allowClear
              placeholder="Choose companies"
              optionFilterProp="label"
              options={(companies || []).filter((c) => c.id !== ownId).map((c) => ({
                value: c.id, label: c.name, disabled: c.status === 'disabled',
              }))}
            />
          </Form.Item>
        ) : (
          <Typography.Paragraph type="secondary">The product is added to your company. A Super Admin can assign it to other companies.</Typography.Paragraph>
        )}

        <Divider />
        <Typography.Title level={5}>2. Knowledge sources</Typography.Title>
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="This becomes the product's knowledge base"
          description="Text is read from the website (every page in the sitemap), the uploaded documents and any pasted text or JSON. The courses, quiz questions and AI buyers are built from it, and every draft waits for a person to approve it before learners see it."
        />
        <Form.Item name="website_url" label="Website" rules={[{ type: 'url', message: 'Use a full address starting with https://' }]}>
          <Input placeholder="https://example.com" maxLength={500} />
        </Form.Item>
        <Form.Item name="sitemap_url" label="Sitemap" extra="Optional. Empty: the website address + /sitemap.xml; without one, the site is read by following its links." rules={[{ type: 'url', message: 'Use a full address starting with https://' }]}>
          <Input placeholder="https://example.com/sitemap.xml" maxLength={500} />
        </Form.Item>
        <Form.Item label="Documents" extra="PDF, Word (.docx), PowerPoint (.pptx), .txt, .md or .json, up to 15 MB each.">
          <Upload.Dragger
            multiple
            accept={ACCEPT}
            fileList={files}
            beforeUpload={(f) => {
              setFiles((list) => [...list, f]);
              return false;
            }}
            onRemove={(f) => setFiles((list) => list.filter((x) => x.uid !== f.uid))}
          >
            <p className="ant-upload-drag-icon"><InboxOutlined /></p>
            <p className="ant-upload-text">Click or drop brochures, price lists, sales decks, manuals</p>
          </Upload.Dragger>
        </Form.Item>
        <Form.List name="texts">
          {(fields, { add, remove }) => (
            <>
              {fields.map((field, i) => (
                <div key={field.key} className="mw-text-source">
                  <Space style={{ justifyContent: 'space-between', width: '100%', marginBottom: 8 }}>
                    <Typography.Text strong>Pasted source {i + 1}</Typography.Text>
                    <Button size="small" type="link" danger onClick={() => remove(field.name)}>Remove</Button>
                  </Space>
                  <TextSourceFields prefix={[field.name]} listName="texts" />
                </div>
              ))}
              <Button icon={<PlusOutlined />} onClick={() => add({ format: 'text' })} block type="dashed">
                Paste text or JSON
              </Button>
            </>
          )}
        </Form.List>
        {stage && <Alert type="info" showIcon style={{ marginTop: 16 }} message={`${stage}…`} />}
      </Form>
    </Drawer>
  );
}

// ── List ─────────────────────────────────────────────────────────────

export default function ProductList() {
  const at = useAdminPath();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: products, isLoading } = useAdminProducts();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const canAdd = ORG_ADMIN_ROLES.includes(user.role);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return products || [];
    return (products || []).filter((p) => [p.name, p.description, p.website_url, ...p.companies.map((c) => c.name)]
      .some((v) => v && v.toLowerCase().includes(s)));
  }, [products, q]);

  const open = (p) => p.canEdit && navigate(at(`/admin/products/${p.id}`));

  return (
    <>
      <div className="mw-toolbar">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Search products or companies"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ maxWidth: 320 }}
          aria-label="Search products"
        />
        {canAdd && <Button type="primary" icon={<PlusOutlined />} onClick={() => setAdding(true)}>Add a product</Button>}
      </div>
      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={rows}
        pagination={rows.length > 20 ? { pageSize: 20 } : false}
        scroll={{ x: 760 }}
        locale={{ emptyText: <Empty description={q ? 'No product matches' : 'No products yet'} /> }}
        onRow={(p) => ({
          onClick: () => open(p),
          onKeyDown: (e) => e.key === 'Enter' && open(p),
          tabIndex: p.canEdit ? 0 : -1,
          className: p.canEdit ? 'mw-row-link' : undefined,
        })}
        columns={[
          {
            title: 'Product',
            render: (_, p) => (
              <Space direction="vertical" size={0}>
                <Space size={6}>
                  <Typography.Text strong>{p.name}</Typography.Text>
                  {!p.canEdit && (
                    <Tooltip title={`Assigned to your company by ${p.owner.name}, who keeps its content`}>
                      <LockOutlined style={{ color: 'var(--mw-muted, #8c8c8c)' }} aria-label="Read only" />
                    </Tooltip>
                  )}
                </Space>
                {p.description && <Typography.Text type="secondary" style={{ fontSize: 13 }}>{p.description}</Typography.Text>}
                {p.website_url && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{p.website_url}</Typography.Text>}
              </Space>
            ),
          },
          {
            title: 'Step',
            width: 230,
            render: (_, p) => {
              const step = productStep(p);
              return (
                <Space size={8} wrap>
                  <Tag color={step.color} className="mw-round-tag">{step.tag}</Tag>
                  <span>{step.text}</span>
                </Space>
              );
            },
          },
          {
            title: 'Companies',
            width: 240,
            render: (_, p) => (
              <Space size={[6, 6]} wrap>
                {p.companies.map((c) => (
                  <Tooltip key={c.id} title={`${c.owner ? 'Owner · ' : 'Assigned '}${day(c.assigned_at)}`}>
                    <Tag className="mw-round-tag" color={c.owner ? 'purple' : 'default'}>{c.name}{c.owner ? ' (owner)' : ''}</Tag>
                  </Tooltip>
                ))}
              </Space>
            ),
          },
          {
            title: 'On sign-up page',
            width: 130,
            responsive: ['lg'],
            render: (_, p) => (p.status === 'published'
              ? <Tooltip title="Listed on the sign-up page"><Tag color="green" className="mw-round-tag">Listed</Tag></Tooltip>
              : <Tag className="mw-round-tag">Not listed</Tag>),
          },
          { title: 'Added', dataIndex: 'created_at', width: 120, render: day, responsive: ['xl'] },
          { title: '', width: 90, align: 'right', render: (_, p) => p.canEdit && <Button shape="round" onClick={(e) => { e.stopPropagation(); open(p); }}>Open</Button> },
        ]}
      />
      {canAdd && <NewProductDrawer open={adding} onClose={() => setAdding(false)} />}
    </>
  );
}
