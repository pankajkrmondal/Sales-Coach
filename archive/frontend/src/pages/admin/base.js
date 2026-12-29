import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Base path of the old admin screens. They are served at /admin/classic/* (the "Detailed
 * review", reachable by any admin), and at /admin/* for Product Managers (AdminGate).
 */
export const CLASSIC = '/admin/classic';

const isClassic = (pathname) => pathname === CLASSIC || pathname.startsWith(`${CLASSIC}/`);

/** /admin/classic when the old screens are open there, otherwise /admin. */
export function useAdminBase() {
  return isClassic(useLocation().pathname) ? CLASSIC : '/admin';
}

/**
 * Turns an /admin/... address into one under the current base, so a link on an old screen
 * stays on the old screens: at('/admin/products') is '/admin/classic/products' there.
 */
export function useAdminPath() {
  const base = useAdminBase();
  return useCallback((path) => (base === '/admin' ? path : path.replace(/^\/admin(?=\/|\?|$)/, base)), [base]);
}

/** The address with the classic base taken off, to match it against /admin/... paths. */
export const withoutClassic = (pathname) => (isClassic(pathname) ? `/admin${pathname.slice(CLASSIC.length)}` : pathname);
