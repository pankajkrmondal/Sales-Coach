import { Dropdown, Tooltip } from 'antd';
import { useTheme } from '../context/ThemeContext.jsx';

const RAYS = Array.from({ length: 8 }, (_, i) => i);

const MODES = [
  { key: 'skyline', label: 'Skyline', swatch: 'linear-gradient(135deg, #6d48e6, #3d5af1 60%, #19b3e6)' },
  { key: 'light', label: 'Light', swatch: 'linear-gradient(135deg, #f7f6f3 50%, #7a922e 50%)' },
  { key: 'dark', label: 'Dark', swatch: 'linear-gradient(135deg, #0a0e0c 50%, #a8c24a 50%)' },
];

/**
 * Theme picker in the top bar: the animated sun/moon button (as in the ATS) opens a menu
 * with Skyline (the default), Light and Dark. In Skyline mode the orb turns violet-to-sky.
 */
export default function ThemeToggle() {
  const { mode, setTheme } = useTheme();
  const current = MODES.find((m) => m.key === mode) ?? MODES[0];

  const menu = {
    selectable: true,
    selectedKeys: [mode],
    items: MODES.map((m) => ({
      key: m.key,
      label: (
        <span className="theme-choice">
          <span className="theme-choice__swatch" style={{ background: m.swatch }} aria-hidden="true" />
          {m.label}
        </span>
      ),
    })),
    onClick: ({ key }) => setTheme(key),
  };

  const cls = `theme-toggle${mode === 'dark' ? ' theme-toggle--dark' : ''}${mode === 'skyline' ? ' theme-toggle--brand' : ''}`;

  return (
    <Dropdown menu={menu} trigger={['click']} placement="bottomRight">
      <Tooltip title={`Theme: ${current.label}`}>
        <button type="button" className={cls} aria-label={`Theme: ${current.label}. Change theme`} aria-haspopup="menu">
          <span className="theme-toggle__orb" aria-hidden="true" />
          <span className="theme-toggle__rays" aria-hidden="true">
            {RAYS.map((i) => (
              <i key={i} style={{ '--i': i }} />
            ))}
          </span>
        </button>
      </Tooltip>
    </Dropdown>
  );
}
