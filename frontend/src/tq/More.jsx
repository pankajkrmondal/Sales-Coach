import { useState } from 'react';
import { Dropdown } from 'antd';
import Icon from './icons.jsx';

/**
 * "More": the rare actions of a row or a card, behind one small button (G-06, D6).
 * items: { key, label, onClick, danger, disabled }; an empty entry is left out, and without entries nothing shows.
 * name: what the actions are for, so that a screen reader hears "More for Asha Rao".
 */
export default function More({ name, items, disabled }) {
  const [open, setOpen] = useState(false);
  const shown = items.filter(Boolean);
  if (!shown.length) return null;
  const menu = {
    items: shown.map(({ key, label, danger, disabled: off }) => ({ key, label, danger, disabled: off })),
    onClick: ({ key }) => {
      setOpen(false);
      shown.find((i) => i.key === key).onClick();
    },
  };
  return (
    <Dropdown menu={menu} trigger={['click']} placement="bottomRight" open={open} onOpenChange={setOpen} autoFocus disabled={disabled}>
      <button type="button" className="tq-btn outline sm" disabled={disabled} aria-haspopup="menu" aria-expanded={open} aria-label={`More for ${name}`}>
        More
        <Icon name="chevron" size={16} width={2} />
      </button>
    </Dropdown>
  );
}
