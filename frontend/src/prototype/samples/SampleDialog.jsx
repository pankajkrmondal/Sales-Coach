import { Modal } from 'antd';
import { Button } from '../../tq/ui.jsx';

/** A question before something happens. The button says what it does; red is for taking away. */
export default function SampleDialog({ title, action, danger, onClose, onConfirm, children }) {
  return (
    <Modal
      title={title}
      open
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div className="smp-foot">
          <Button onClick={onClose}>Cancel</Button>
          <Button kind={danger ? 'danger' : 'primary'} onClick={onConfirm}>
            {action}
          </Button>
        </div>
      }
    >
      <div className="tq-panel">{children}</div>
    </Modal>
  );
}
