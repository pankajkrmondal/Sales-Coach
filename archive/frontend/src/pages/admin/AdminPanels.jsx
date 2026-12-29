/**
 * Platform panels of the Admin Panel that have no file of their own:
 * AI cost, and sign-up approvals with the sign-up switch.
 */
import { useState } from 'react';
import { App, Button, Card, Col, DatePicker, Progress, Row, Space, Switch, Table, Tabs, Tooltip, Typography } from 'antd';
import { CalendarOutlined, InfoCircleOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { IconTile } from '../../components/ui.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import api, { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../constants/roles.js';

export function usd(n) {
  return `$${Number(n || 0).toFixed(n < 1 ? 4 : 2)}`;
}

const RANGE_PRESETS = [
  { label: 'Today', value: [dayjs(), dayjs()] },
  { label: 'This month', value: [dayjs().startOf('month'), dayjs()] },
  { label: 'Last month', value: [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')] },
  { label: 'Last 30 days', value: [dayjs().subtract(29, 'day'), dayjs()] },
];

const UNASSIGNED = (
  <Typography.Text type="secondary">
    Unassigned{' '}
    <Tooltip title="Calls logged before 8 Dec 2026, when company and product tracking started, and script runs.">
      <InfoCircleOutlined />
    </Tooltip>
  </Typography.Text>
);

const splitColumns = [
  { title: 'Learner use', dataIndex: 'learnerUsd', align: 'right', render: usd, responsive: ['md'] },
  { title: 'Course building', dataIndex: 'buildUsd', align: 'right', render: usd, responsive: ['md'] },
  { title: 'Calls', dataIndex: 'calls', align: 'right' },
  { title: 'Total', dataIndex: 'costUsd', align: 'right', render: (v) => <strong>{usd(v)}</strong> },
];

export function CostPanel() {
  const [range, setRange] = useState(() => [dayjs().startOf('month'), dayjs()]);
  const from = range[0].format('YYYY-MM-DD');
  const to = range[1].format('YYYY-MM-DD');
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['ai-usage', from, to],
    queryFn: () => api.get('/admin/ai/usage', { params: { from, to } }).then((r) => r.data),
    refetchInterval: 60_000,
    placeholderData: (prev) => prev,
  });
  const inRange = data?.range;

  const columns = [
    { title: 'Route', dataIndex: 'route' },
    { title: 'Model', dataIndex: 'model' },
    { title: 'Status', dataIndex: 'status' },
    { title: 'Calls', dataIndex: 'calls', align: 'right' },
    { title: 'Input tokens', dataIndex: 'inputTokens', align: 'right' },
    { title: 'Cached', dataIndex: 'cachedTokens', align: 'right' },
    { title: 'Output tokens', dataIndex: 'outputTokens', align: 'right' },
    { title: 'Cost', dataIndex: 'costUsd', align: 'right', render: usd },
  ];

  return (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {['day', 'month'].map((p) => (
          <Col xs={24} md={12} key={p}>
            <Card loading={isLoading}>
              <Space size={16} align="center" style={{ marginBottom: 12 }}>
                <IconTile icon={p === 'day' ? <ThunderboltOutlined /> : <CalendarOutlined />} color={p === 'day' ? 'violet' : 'cyan'} />
                <div>
                  <div className="mw-stat-label" style={{ marginTop: 0 }}>{p === 'day' ? 'AI spend today (IST)' : 'AI spend this month'}</div>
                  <div className="mw-stat-value">{usd(data?.[p]?.totalUsd)}</div>
                </div>
              </Space>
              <Progress
                percent={Math.min(100, Math.round(((data?.[p]?.totalUsd || 0) / (data?.[p]?.capUsd || 1)) * 100))}
                format={() => `cap ${usd(data?.[p]?.capUsd)}`}
                strokeColor={{ '0%': 'var(--mw-primary)', '100%': 'var(--mw-primary-hover)' }}
              />
            </Card>
          </Col>
        ))}
      </Row>
      {data?.daily?.length > 0 && (
        <Card title="Daily spend, last 14 days (IST)" style={{ marginBottom: 24 }}>
          <Space align="end" size={6} style={{ height: 120 }}>
            {data.daily.map((d) => {
              const max = Math.max(...data.daily.map((x) => x.cost_usd), 0.0001);
              return (
                <Space key={d.day} direction="vertical" size={2} align="center">
                  <Typography.Text style={{ fontSize: 11 }}>{usd(d.cost_usd)}</Typography.Text>
                  <div title={`${d.day}: ${d.calls} calls`} style={{ width: 28, height: Math.max(2, (d.cost_usd / max) * 70), background: 'var(--mw-grad-primary)', borderRadius: 6 }} />
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>{dayjs(d.day).format('DD MMM')}</Typography.Text>
                </Space>
              );
            })}
          </Space>
        </Card>
      )}
      <Card
        title="Spend by company and product"
        extra={(
          <DatePicker.RangePicker
            value={range}
            onChange={(v) => v?.[0] && v?.[1] && setRange(v)}
            presets={RANGE_PRESETS}
            allowClear={false}
            format="DD MMM YYYY"
            disabledDate={(d) => d.isAfter(dayjs(), 'day')}
          />
        )}
      >
        <Space size={32} wrap style={{ marginBottom: 16 }}>
          <div>
            <div className="mw-stat-label" style={{ marginTop: 0 }}>Total for these dates (IST)</div>
            <div className="mw-stat-value">{usd(inRange?.totalUsd)}</div>
          </div>
          <div>
            <div className="mw-stat-label" style={{ marginTop: 0 }}>AI calls</div>
            <div className="mw-stat-value">{inRange?.calls ?? 0}</div>
          </div>
        </Space>
        <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
          Learner use (assistant, roleplays, scoring, practice buyers) is charged to the learner&apos;s company.
          Course building is charged to the company that owns the product.
        </Typography.Paragraph>
        <Tabs
          items={[
            {
              key: 'company',
              label: 'By company',
              children: (
                <Table
                  size="small"
                  rowKey={(r) => r.id || 'none'}
                  loading={isLoading || isFetching}
                  dataSource={inRange?.byCompany || []}
                  pagination={false}
                  locale={{ emptyText: 'No AI calls in these dates' }}
                  columns={[{ title: 'Company', dataIndex: 'name', render: (v, r) => (r.id ? v : UNASSIGNED) }, ...splitColumns]}
                />
              ),
            },
            {
              key: 'product',
              label: 'By product',
              children: (
                <Table
                  size="small"
                  rowKey={(r) => r.id || 'none'}
                  loading={isLoading || isFetching}
                  dataSource={inRange?.byProduct || []}
                  pagination={false}
                  locale={{ emptyText: 'No AI calls in these dates' }}
                  columns={[
                    { title: 'Product', dataIndex: 'name', render: (v, r) => (r.id ? v : UNASSIGNED) },
                    { title: 'Owner', dataIndex: 'owner', render: (v) => v || '—', responsive: ['lg'] },
                    ...splitColumns,
                  ]}
                />
              ),
            },
            {
              key: 'route',
              label: 'By route and model',
              children: (
                <>
                  <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
                    Key: {data?.keyAlias ?? '…'}, environment: {data?.environment ?? '…'}
                  </Typography.Paragraph>
                  <Table
                    size="small"
                    rowKey={(r) => `${r.route}-${r.model}-${r.status}`}
                    loading={isLoading || isFetching}
                    columns={columns}
                    dataSource={inRange?.byRoute || []}
                    pagination={false}
                    scroll={{ x: 760 }}
                  />
                </>
              ),
            },
          ]}
        />
      </Card>
    </>
  );
}

export function PendingUsersPanel() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['pending-users'],
    queryFn: () => api.get('/admin/users/pending').then((r) => r.data.users),
  });
  const approve = useMutation({
    mutationFn: (id) => api.post(`/admin/users/${id}/approve`),
    onSuccess: () => {
      message.success('User approved');
      queryClient.invalidateQueries({ queryKey: ['pending-users'] });
    },
    onError: (err) => message.error(errorMessage(err)),
  });

  const { user } = useAuth();
  return (
    <>
      {/* The sign-up switch and product listing are platform settings: Super Admins only */}
      {user.role === ROLES.SUPER_ADMIN && <SignupSettings />}
      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={data || []}
        locale={{ emptyText: 'No sign-ups waiting for approval' }}
        columns={[
          { title: 'Name', dataIndex: 'name' },
          { title: 'Email', dataIndex: 'email' },
          { title: 'Email verified', dataIndex: 'email_verified_at', render: (v) => (v ? 'Yes' : 'No') },
          { title: 'Signed up', dataIndex: 'created_at', render: (v) => dayjs(v).format('DD MMM YYYY HH:mm') },
          {
            title: '',
            render: (_, row) => (
              <Button
                type="primary"
                size="small"
                disabled={row.source === 'self_signup' && !row.email_verified_at}
                loading={approve.isPending && approve.variables === row.id}
                onClick={() => approve.mutate(row.id)}
              >
                Approve
              </Button>
            ),
          },
        ]}
      />
    </>
  );
}

/** Sign-up on/off switch and which products appear in the sign-up list (published). */
function SignupSettings() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['signup-settings'],
    queryFn: () => api.get('/admin/settings/signup').then((r) => r.data),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['signup-settings'] });
  const toggle = useMutation({
    mutationFn: (enabled) => api.put('/admin/settings/signup', { enabled }),
    onSuccess: (r) => { message.success(r.data.enabled ? 'Sign-up is open' : 'Sign-up is closed'); refresh(); },
    onError: (err) => message.error(errorMessage(err)),
  });
  const productStatus = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/admin/products/${id}/status`, { status }),
    onSuccess: refresh,
    onError: (err) => message.error(errorMessage(err)),
  });
  if (!data) return null;
  return (
    <Card size="small" style={{ marginBottom: 16 }}>
      <Space wrap size="large">
        <Space>
          <Switch checked={data.enabled} loading={toggle.isPending} onChange={(v) => toggle.mutate(v)} />
          <Typography.Text>Public sign-up {data.enabled ? 'open' : 'closed'}</Typography.Text>
        </Space>
        {data.products.map((p) => (
          <Space key={p.id}>
            <Switch
              size="small"
              checked={p.status === 'published'}
              loading={productStatus.isPending && productStatus.variables?.id === p.id}
              onChange={(v) => productStatus.mutate({ id: p.id, status: v ? 'published' : 'draft' })}
            />
            <Typography.Text>{p.name} listed for sign-up</Typography.Text>
          </Space>
        ))}
      </Space>
    </Card>
  );
}

