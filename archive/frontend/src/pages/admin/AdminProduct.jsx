/**
 * The admin's products, and the one last opened (remembered in this browser). The
 * product page sets it, so old section addresses (/admin/course…) open that product
 * again (doc 15, Phase 4). There is no picker any more: the product is in the address.
 */
import { createContext, useContext, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api.js';

const STORAGE_KEY = 'sc-admin-product';
const AdminProductContext = createContext(null);

/** Every product in the list, including ones another company assigned to this one (canEdit false). */
export function useAdminProducts() {
  return useQuery({
    queryKey: ['admin-products'],
    queryFn: () => api.get('/admin/products').then((r) => r.data.products),
  });
}

export function AdminProductProvider({ children }) {
  const { data: all, isLoading } = useAdminProducts();
  // The content sections work only on products this admin may edit
  const products = useMemo(() => all?.filter((p) => p.canEdit), [all]);
  const [chosen, setChosen] = useState(() => localStorage.getItem(STORAGE_KEY));
  const value = useMemo(() => {
    const product = products?.find((p) => p.id === chosen) || products?.[0] || null;
    return {
      products: products || [],
      isLoading,
      product,
      productId: product?.id || null,
      setProductId: (id) => {
        setChosen(id);
        if (id) localStorage.setItem(STORAGE_KEY, id);
      },
    };
  }, [products, isLoading, chosen]);
  return <AdminProductContext.Provider value={value}>{children}</AdminProductContext.Provider>;
}

/** { products, product, productId, setProductId, isLoading } */
export function useAdminProduct() {
  const ctx = useContext(AdminProductContext);
  if (!ctx) throw new Error('useAdminProduct needs <AdminProductProvider>');
  return ctx;
}
