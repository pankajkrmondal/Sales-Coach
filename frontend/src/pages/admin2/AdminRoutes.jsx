import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import AdminShell from './AdminShell.jsx';
import AdminHome from './AdminHome.jsx';
import Products from './Products.jsx';
import AddProduct from './AddProduct.jsx';
import ProductPage from './ProductPage.jsx';
import People from './People.jsx';
import Companies from './Companies.jsx';
import Settings from './Settings.jsx';
import ActivityLog from './ActivityLog.jsx';
import Refused from './Refused.jsx';
import Tracks from './Tracks.jsx';

export default function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminShell />}>
        <Route index element={<AdminHome />} />
        <Route path="home" element={<AdminHome />} />
        <Route path="products" element={<Products />} />
        <Route path="products/new" element={<AddProduct />} />
        <Route path="products/:id/*" element={<ProductPage />} />
        <Route path="tracks" element={<Tracks />} />
        <Route path="people/*" element={<People />} />
        <Route path="companies/*" element={<Companies />} />
        <Route path="settings/*" element={<Settings />} />
        <Route path="activity-log/*" element={<ActivityLog />} />
        <Route path="*" element={<Refused />} />
      </Route>
    </Routes>
  );
}
