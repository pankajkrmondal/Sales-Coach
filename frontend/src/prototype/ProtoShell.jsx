import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useProto } from './store.jsx';
import { ADMIN_ROLES, HOME_OF, PERSONAS, ROLE_LABEL } from './data.js';
import { Band, Brand, Button } from './ui.jsx';
import Icon from './icons.jsx';
import ProtoChip from './ProtoChip.jsx';
import { courseView, initials, learnPath, stagesFor } from './selectors.js';

const P = '/prototype';

/**
 * The menu of each role in groups, as on the v2 boards. Both admins have the Activity log
 * (a Company Admin sees their own company's entries); the Company Admin gets Settings with
 * the rules read-only, as the V2Rules board says. Tracks is Beta.
 */
function menuFor(role, learner) {
  if (role === 'super_admin') {
    return [
      { label: 'Overview', items: [{ to: `${P}/admin`, icon: 'home', label: 'Home', match: (p) => p === `${P}/admin` }] },
      {
        label: 'Manage',
        items: [
          { to: `${P}/admin/products`, icon: 'products', label: 'Products', match: (p) => p.startsWith(`${P}/admin/products`) },
          { to: `${P}/admin/tracks`, icon: 'tracks', label: 'Tracks', match: (p) => p.startsWith(`${P}/admin/tracks`) },
          { to: `${P}/admin/people`, icon: 'people', label: 'People', match: (p) => p.startsWith(`${P}/admin/people`) },
          { to: `${P}/admin/companies`, icon: 'companies', label: 'Companies', match: (p) => p.startsWith(`${P}/admin/companies`) },
        ],
      },
      {
        label: 'System',
        items: [
          { to: `${P}/admin/settings`, icon: 'settings', label: 'Settings', match: (p) => p.startsWith(`${P}/admin/settings`) },
          { to: `${P}/admin/activity`, icon: 'clock', label: 'Activity log', match: (p) => p.startsWith(`${P}/admin/activity`) },
        ],
      },
    ];
  }
  if (role === 'company_admin') {
    return [
      { label: 'Overview', items: [{ to: `${P}/admin`, icon: 'home', label: 'Home', match: (p) => p === `${P}/admin` }] },
      {
        label: 'Manage',
        items: [
          { to: `${P}/admin/people`, icon: 'people', label: 'People', match: (p) => p.startsWith(`${P}/admin/people`) },
          { to: `${P}/learn`, icon: 'preview', label: 'Course preview', match: (p) => p.startsWith(`${P}/learn`) },
        ],
      },
      {
        label: 'System',
        items: [
          { to: `${P}/admin/settings`, icon: 'settings', label: 'Settings', match: (p) => p.startsWith(`${P}/admin/settings`) },
          { to: `${P}/admin/activity`, icon: 'clock', label: 'Activity log', match: (p) => p.startsWith(`${P}/admin/activity`) },
        ],
      },
    ];
  }
  if (role === 'learner') {
    const { stages, learnTo } = learner;
    const { sales } = stages;
    // G-07: one Learning stage, a group with its two parts under it. The group opens the part
    // the learner is on; it is ticked when both parts are done.
    const inProduct = !stages.learnOff && !stages.learning.done;
    return [
      {
        label: 'Your training',
        items: [
          { to: `${P}/learn`, icon: 'home', label: 'Home', match: (p) => p === `${P}/learn` },
          {
            to: inProduct ? learnTo : `${P}/learn/sales`,
            icon: 'learn',
            label: 'Learning',
            group: true,
            done: stages.learn.done,
            match: () => false,
            // The two parts, under the group; the chevron shows or hides them
            children: [
              // Left out for a learner who has Product learning switched off
              ...(stages.learnOff
                ? []
                : [
                    {
                      to: learnTo,
                      label: 'Product learning',
                      sub: true,
                      done: stages.learning.done,
                      match: (p) => p.startsWith(`${P}/learn/lesson`) || p.startsWith(`${P}/learn/quiz`),
                    },
                  ]),
              {
                to: `${P}/learn/sales`,
                label: 'Sales learning',
                sub: true,
                locked: !sales.open,
                done: sales.done,
                // "3 of 5" while the learner is on it
                count: sales.open && !sales.done ? `${sales.view.doneCount} of ${sales.view.total}` : null,
                match: (p) => p.startsWith(`${P}/learn/sales`),
              },
            ],
          },
          // Retired by G-07: Product learning and Sales training were two stages of their own
          // { to: learnTo, icon: 'learn', label: 'Product learning', done: stages.learning.done, match: ... },
          // { to: `${P}/learn/sales`, icon: 'target', label: 'Sales training', locked: !stages.sales.open, done: stages.sales.done, match: ... },
          {
            to: `${P}/learn/practise`,
            icon: 'practise',
            label: 'Practise',
            locked: !stages.practise.open,
            done: stages.practise.done,
            match: (p) => p.startsWith(`${P}/learn/practise`),
          },
          {
            to: `${P}/learn/certification`,
            icon: 'award',
            label: 'Certification',
            locked: !stages.cert.open,
            done: stages.cert.done,
            match: (p) => p.startsWith(`${P}/learn/certification`),
          },
        ],
      },
    ];
  }
  // Sales Manager and Product Manager stay in Beta: they work as today in the real app
  return [{ label: 'Beta', items: [{ to: `${P}/beta`, icon: 'settings', label: 'Settings', match: (p) => p.startsWith(`${P}/beta`) }] }];
}

/** One menu link, with its state at the end: locked, done (a tick) or "3 of 5". */
function NavItem({ item, path, current }) {
  return (
    <Link
      to={item.to}
      className={`tq-nav-item${item.locked ? ' locked' : ''}${item.group ? ' group' : ''}${item.sub ? ' sub' : ''}`}
      aria-current={current ?? item.match(path) ? 'page' : undefined}
      // The state is read with the name: "Practise, locked", "Product learning, done", "Sales learning, 3 of 5"
      aria-label={item.locked ? `${item.label}, locked` : item.done ? `${item.label}, done` : item.count ? `${item.label}, ${item.count}` : undefined}
    >
      {item.icon && <Icon name={item.icon} />}
      <span>{item.label}</span>
      {item.locked && (
        <span className="end" aria-hidden="true">
          <Icon name="lock" size={15} width={2} />
        </span>
      )}
      {!item.locked && item.done && (
        <span className="tick" aria-hidden="true">
          <Icon name="check" size={12} width={2.5} />
        </span>
      )}
      {!item.locked && !item.done && item.count && (
        <span className="end count" aria-hidden="true">
          {item.count}
        </span>
      )}
    </Link>
  );
}

/**
 * A menu group with its parts under it (G-07: Learning, with Product learning and Sales
 * learning). The chevron shows or hides the parts; while they are hidden, the group is marked
 * as the current page when one of them is.
 */
function NavGroup({ item, path }) {
  const [open, setOpen] = useState(true);
  const id = `nav-${item.label.toLowerCase().replace(/\W+/g, '-')}-parts`;
  const onPart = item.children.some((c) => c.match(path));
  return (
    <>
      <div className="tq-nav-grouprow">
        <NavItem item={item} path={path} current={!open && onPart} />
        <button
          type="button"
          className="tq-nav-toggle"
          aria-expanded={open}
          aria-controls={id}
          aria-label={`${open ? 'Hide' : 'Show'} the parts of ${item.label}`}
          onClick={() => setOpen((o) => !o)}
        >
          <Icon name="chevron" size={16} width={2} style={{ transform: open ? 'rotate(180deg)' : undefined }} />
        </button>
      </div>
      {open && (
        <div id={id} className="tq-nav-items">
          {item.children.map((c) => (
            <NavItem key={c.label} item={c} path={path} />
          ))}
        </div>
      )}
    </>
  );
}

/** The context pill under the name: what this menu covers. */
function contextFor(state, role) {
  if (role === 'learner') {
    const product = state.products.find((p) => p.id === state.learner.productId);
    return `${product.name} sales training`;
  }
  if (role === 'super_admin') return 'All companies';
  if (role === 'company_admin') return state.companies.find((c) => c.id === PERSONAS.company_admin.company)?.name ?? 'Your company';
  return `${ROLE_LABEL[role]} · Beta`;
}

/** The line under the name on the user card. */
function userLine(state, role) {
  const person = PERSONAS[role];
  const company = state.companies.find((c) => c.id === person.company)?.name;
  if (role === 'learner') {
    const me = state.people.find((p) => p.id === person.id);
    const team = state.teams?.find((t) => t.id === me?.team)?.name;
    return [team, company].filter(Boolean).join(' · ');
  }
  if (role === 'super_admin') return ROLE_LABEL[role];
  if (role === 'company_admin') return `${ROLE_LABEL[role]} · ${company}`;
  return `${ROLE_LABEL[role]} · Beta`;
}

/** Pages a role may not open: refused as the real app will refuse them, and logged. */
export function Allow({ roles, what, children }) {
  const { state, act } = useProto();
  const allowed = roles.includes(state.role);
  const logged = useRef('');
  useEffect(() => {
    // Logged once per refusal (React runs effects twice in development)
    const key = `${state.role}:${what}`;
    if (!allowed && state.role && logged.current !== key) {
      logged.current = key;
      act('ACCESS_DENIED', { what });
    }
  }, [allowed, state.role, what, act]);
  if (allowed) return children;
  return (
    <section className="tq-card" style={{ alignItems: 'flex-start', padding: '32px 28px' }}>
      <span className="tq-dot todo" style={{ width: 44, height: 44 }}>
        <Icon name="lock" size={20} />
      </span>
      <h1 className="tq-h1">
        Only the {roles.map((r) => ROLE_LABEL[r]).join(' or ')} can open {what}
      </h1>
      <p className="tq-lead">
        You are signed in as {ROLE_LABEL[state.role]}. In the app this page is not in your menu, and the server refuses it too. The attempt
        is in the Activity log.
      </p>
      <Link to={HOME_OF[state.role]} className="tq-btn primary">
        Go to your home
      </Link>
    </section>
  );
}

export default function ProtoShell() {
  const { state } = useProto();
  const location = useLocation();
  const navigate = useNavigate();

  if (!state.role) return <Navigate to="/prototype" replace />;

  const role = state.role;
  const path = location.pathname;
  const previewing = ADMIN_ROLES.includes(role) && path.startsWith(`${P}/learn`);
  let learner = null;
  if (role === 'learner') {
    const view = courseView(state);
    learner = { stages: stagesFor(state, view), learnTo: learnPath(view) };
  }
  const groups = menuFor(role, learner);
  const person = PERSONAS[role];

  return (
    <div className="tq-frame">
      <nav aria-label="Main menu" className="tq-nav">
        <div className="tq-nav-top">
          <Brand />
          <span className="tq-ctx">
            <Icon name="products" size={14} width={2} />
            {contextFor(state, role)}
          </span>
        </div>
        {groups.map((g) => (
          <div key={g.label} className="tq-nav-group">
            <p className="tq-nav-label">{g.label}</p>
            {g.items.map((item) =>
              item.children ? (
                <NavGroup key={item.label} item={item} path={path} />
              ) : (
                <NavItem key={item.label} item={item} path={path} />
              ),
            )}
          </div>
        ))}
        <div className="tq-usercard">
          <span className="av" aria-hidden="true">
            {initials(person.name)}
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span className="nm">{person.name}</span>
            <span className="sb">{userLine(state, role)}</span>
          </span>
        </div>
      </nav>

      <main className="tq-main">
        <div className="tq-col">
          {previewing && (
            <Band icon="preview">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <p>
                  <strong>You are previewing the course as a learner.</strong> You see Asha&apos;s example progress, as she sees it. Nothing you do here changes it.
                </p>
                <Button size="sm" w6 onClick={() => navigate(`${P}/admin`)}>
                  Back to admin
                </Button>
              </div>
            </Band>
          )}
          <Outlet />
        </div>
      </main>

      <ProtoChip />
    </div>
  );
}
