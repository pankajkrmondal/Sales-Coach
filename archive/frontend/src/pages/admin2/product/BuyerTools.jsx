import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, App, Checkbox, Form, Modal, Segmented, Select } from 'antd';
import api, { errorMessage } from '../../../services/api.js';
import { Button } from '../../../tq/ui.jsx';

const LEVELS = [
  { value: 'easy', label: 'Easy', help: 'Open and friendly; raises only the main concerns.' },
  { value: 'realistic', label: 'Realistic', help: 'Like a real busy buyer.' },
  { value: 'tough', label: 'Tough', help: 'Rushed and sceptical; pushes back and asks for proof.' },
];
const FIELDS = [['industry', 'Industry'], ['size', 'Company size'], ['team', 'Team setup'], ['need', 'Main need']];

/** Admin builds a buyer for a role (Tier 3 AI, about a minute). Learners cannot add buyers. */
function AddBuyerModal({ open, onClose, productId, options, takenRoles }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const build = useMutation({
    mutationFn: (values) => api.post(`/admin/products/${productId}/personas`, values, { timeout: 300_000 }).then((r) => r.data),
    onSuccess: () => {
      message.success('Buyer added as a draft. Try a test call, then approve it.');
      queryClient.invalidateQueries({ queryKey: ['buyers', productId] });
      form.resetFields();
      onClose();
    },
    onError: (err) => message.error(errorMessage(err)),
  });
  const roles = (options.role || []).map((r) => ({ value: r, label: takenRoles.has(r) ? `${r} (has a buyer)` : r }));
  return (
    <Modal
      open={open}
      title="Add a buyer"
      okText="Add buyer"
      onOk={() => form.submit()}
      confirmLoading={build.isPending}
      onCancel={() => !build.isPending && onClose()}
      destroyOnHidden
    >
      <p className="tq-sub" style={{ marginTop: 0 }}>The AI writes the buyer from the approved customers and objections. It takes about a minute.</p>
      <Form form={form} layout="vertical" initialValues={{ is_certification: false }} onFinish={(v) => build.mutate(v)}>
        <Form.Item name="role" label="Role" rules={[{ required: true, message: 'Choose a role' }]}>
          <Select placeholder="Choose a role" options={roles} showSearch />
        </Form.Item>
        {FIELDS.map(([key, label]) => (options[key] || []).length > 0 && (
          <Form.Item key={key} name={key} label={`${label} (optional)`}>
            <Select allowClear placeholder="Any" options={options[key].map((v) => ({ value: v, label: v }))} />
          </Form.Item>
        ))}
        <Form.Item name="is_certification" valuePropName="checked">
          <Checkbox>Use for certification calls (not practice)</Checkbox>
        </Form.Item>
      </Form>
      {build.isPending && <Alert type="info" showIcon message="Writing the buyer, this takes about a minute…" />}
    </Modal>
  );
}

/**
 * Above the AI buyers list: how hard practice buyers are (for every learner), adding a
 * buyer, and which roles learners cannot practise yet because no buyer has that role.
 */
export default function BuyerTools({ productId, program, options = {}, buyers }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const level = program?.settings?.practice_difficulty || 'realistic';
  const save = useMutation({
    mutationFn: (v) => api.patch(`/admin/products/${productId}/roleplay-settings`, { practice_difficulty: v }),
    onSuccess: () => {
      message.success('Saved. New practice calls use this level.');
      queryClient.invalidateQueries({ queryKey: ['buyers', productId] });
    },
    onError: (err) => message.error(errorMessage(err)),
  });
  const practiceRoles = new Set(buyers.filter((b) => !b.is_certification && b.role).map((b) => b.role));
  const missing = (options.role || []).filter((r) => !practiceRoles.has(r));

  return (
    <div className="tq-buyer-tools">
      <div className="tq-buyer-level">
        <div>
          <b>Buyer for practice</b>
          <span>{LEVELS.find((l) => l.value === level)?.help} Every learner gets this level. Certification is always Realistic.</span>
        </div>
        <Segmented
          value={level}
          disabled={save.isPending || !program}
          onChange={(v) => save.mutate(v)}
          options={LEVELS.map((l) => ({ value: l.value, label: l.label }))}
        />
      </div>
      <div className="tq-buyer-add">
        <span>
          {missing.length
            ? <>Roles with no practice buyer, so learners do not see them yet: <b>{missing.join(', ')}</b>.</>
            : 'Every role has a practice buyer.'}
          {' '}Only admins add buyers; learners practise with the approved ones.
        </span>
        <Button kind="primary" onClick={() => setAdding(true)}>Add a buyer</Button>
      </div>
      <AddBuyerModal open={adding} onClose={() => setAdding(false)} productId={productId} options={options} takenRoles={practiceRoles} />
    </div>
  );
}
