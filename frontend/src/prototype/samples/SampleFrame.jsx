import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { menuFor } from '../../pages/admin2/nav.js';
import Icon from '../../tq/icons.jsx';
import { Brand, Button, cx } from '../../tq/ui.jsx';
import '../../pages/admin2/AdminShell.css';
import './samples.css';

// The samples that a menu item can open; the other items are shown but lead nowhere here
const OPENS = { Companies: 'companies', Products: 'review', 'AI cost': 'ai-cost', Home: 'learner-home', Practise: 'drill' };
const PAGE = { companies: 'Companies', dialog: 'Companies', review: 'Products', 'ai-cost': 'AI cost', 'learner-home': 'Home', drill: 'Practise' };

// The Super Admin's real menu, with the new page "AI cost" (package 6A)
const ADMIN_MENU = menuFor('super_admin').map((g) => (g.label === 'System' ? { ...g, items: [...g.items, { icon: 'dollar', label: 'AI cost' }] } : g));
const LEARNER_MENU = [
  {
    label: 'Your course',
    items: [
      { icon: 'home', label: 'Home' },
      { icon: 'learn', label: 'Learning' },
      { icon: 'practise', label: 'Practise' },
      { icon: 'award', label: 'Certification' },
    ],
  },
];
const SIDES = {
  admin: { menu: ADMIN_MENU, context: 'All companies', name: 'Meera Shah', role: 'Super Admin', initials: 'MS' },
  learner: { menu: LEARNER_MENU, context: 'Acme Basics', name: 'Asha Rao', role: 'Learner · Northwind', initials: 'AR' },
};

/** The app's frame around a sample. On a phone the menu opens from a slim bar, as in the learner app today. */
export default function SampleFrame({ side }) {
  const { menu, context, name, role, initials } = SIDES[side];
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const here = PAGE[pathname.split('/').pop()];

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="tq-frame">
      <div className="tq-phonebar">
        <Brand size={32} nameSize={17} bySize={9} />
        <Button size="sm" aria-expanded={open} aria-controls="smp-menu" onClick={() => setOpen((o) => !o)}>
          {open ? 'Close menu' : 'Menu'}
        </Button>
      </div>
      <nav id="smp-menu" className={cx('tq-nav', !open && 'shut')} aria-label="Main menu">
        <div className="tq-nav-top">
          <Brand />
          <span className="tq-ctx">
            <Icon name="products" size={14} width={2} />
            {context}
          </span>
        </div>
        {menu.map((group) => (
          <div key={group.label} className="tq-nav-group">
            <p className="tq-nav-label">{group.label}</p>
            <div className="tq-nav-items">
              {group.items.map((item) => {
                const sample = !(side === 'admin' && item.label === 'Home') && OPENS[item.label];
                const Tag = sample ? Link : 'span';
                return (
                  <Tag
                    key={item.label}
                    {...(sample && { to: `/prototype/samples/${sample}` })}
                    className="tq-nav-item"
                    aria-current={item.label === here ? 'page' : undefined}
                  >
                    <Icon name={item.icon} />
                    <span>{item.label}</span>
                  </Tag>
                );
              })}
            </div>
          </div>
        ))}
        <div className="tq-nav-foot">
          <div className="tq-usercard">
            <span className="av" aria-hidden="true">
              {initials}
            </span>
            <span className="smp-user">
              <span className="nm">{name}</span>
              <span className="sb">{role}</span>
            </span>
          </div>
        </div>
      </nav>
      <main className="tq-main">
        <div className="tq-col">
          <Outlet />
          <p className="tq-small">
            Sample with made-up data. <Link to="/prototype/samples">All samples</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
