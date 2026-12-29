/**
 * Menu structure per role for the new admin shell.
 * Ported from prototype ProtoShell.jsx structure, using real role names.
 */

export function menuFor(role) {
  if (role === 'super_admin') {
    return [
      {
        label: 'Overview',
        items: [{ to: '/admin', icon: 'home', label: 'Home', match: (p) => p === '/admin' }],
      },
      {
        label: 'Manage',
        items: [
          { to: '/admin/products', icon: 'products', label: 'Products', match: (p) => p.startsWith('/admin/products') },
          { to: '/admin/tracks', icon: 'list', label: 'Tracks', match: (p) => p.startsWith('/admin/tracks') },
          { to: '/admin/people', icon: 'people', label: 'People', match: (p) => p.startsWith('/admin/people') },
          { to: '/admin/companies', icon: 'companies', label: 'Companies', match: (p) => p.startsWith('/admin/companies') },
        ],
      },
      {
        label: 'System',
        items: [
          { to: '/admin/ai-cost', icon: 'dollar', label: 'AI cost', match: (p) => p.startsWith('/admin/ai-cost') },
          { to: '/admin/settings', icon: 'settings', label: 'Settings', match: (p) => p.startsWith('/admin/settings') },
          { to: '/admin/activity-log', icon: 'activity', label: 'Activity log', match: (p) => p.startsWith('/admin/activity-log') },
        ],
      },
    ];
  }

  if (role === 'company_admin') {
    return [
      {
        label: 'Overview',
        items: [{ to: '/admin', icon: 'home', label: 'Home', match: (p) => p === '/admin' }],
      },
      {
        label: 'Manage',
        items: [
          { to: '/admin/people', icon: 'people', label: 'People', match: (p) => p.startsWith('/admin/people') },
          { to: '/learn', icon: 'preview', label: 'Course preview', match: (p) => p.startsWith('/learn') },
        ],
      },
      {
        label: 'System',
        items: [
          { to: '/admin/settings', icon: 'settings', label: 'Settings', match: (p) => p.startsWith('/admin/settings') },
          { to: '/admin/activity-log', icon: 'activity', label: 'Activity log', match: (p) => p.startsWith('/admin/activity-log') },
        ],
      },
    ];
  }

  // P3: their own products only; the server limits the lists
  if (role === 'product_manager') {
    return [
      {
        label: 'Overview',
        items: [{ to: '/admin', icon: 'home', label: 'Home', match: (p) => p === '/admin' }],
      },
      {
        label: 'Manage',
        items: [
          { to: '/admin/products', icon: 'products', label: 'Products', match: (p) => p.startsWith('/admin/products') },
          { to: '/learn', icon: 'preview', label: 'Course preview', match: (p) => p.startsWith('/learn') },
        ],
      },
    ];
  }

  return [];
}

export function getActiveMenuItem(pathname, role) {
  const menu = menuFor(role);
  for (const group of menu) {
    for (const item of group.items) {
      if (item.match(pathname)) {
        return item;
      }
    }
  }
  return null;
}
