import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { Suspense, lazy, useState } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { CartProvider, useCart } from './context/CartContext';
import ProtectedRoute from './components/ProtectedRoute';
import './i18n';
import SideDrawer from './components/SideDrawer';
import ServerWakeNotice from './components/ServerWakeNotice';

const Home = lazy(() => import('./pages/Home'));
const Cart = lazy(() => import('./pages/Cart'));
const Login = lazy(() => import('./pages/Login'));
const Playground = lazy(() => import('./pages/Playground'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const OrderStatus = lazy(() => import('./pages/OrderStatus'));

// Wrapper to provide cart count to Navbar
const AppContent = () => {
  const { cartItemCount } = useCart();
  const location = useLocation();
  const isPublicPage = !['/admin', '/login'].some(path => location.pathname.startsWith(path));
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen bg-dark-bg text-gray-900 font-sans">
      {isPublicPage && <Navbar cartItemCount={cartItemCount} onMenuClick={() => setIsDrawerOpen(true)} />}
      {isPublicPage && <SideDrawer isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />}

      <Suspense fallback={<div className="px-4 py-10 text-center text-sm text-gray-600">Loading page...</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/login" element={<Login />} />
          <Route path="/playground" element={<Playground />} />
          <Route path="/admin" element={
            <ProtectedRoute>
              <AdminDashboard />
            </ProtectedRoute>
          } />
          <Route path="/order-status" element={<OrderStatus />} />
          <Route path="/order-status/:uuid" element={<OrderStatus />} />
        </Routes>
      </Suspense>
      {isPublicPage && (
        <div className="transition-all duration-300">
          <Footer />
        </div>
      )}
      <ServerWakeNotice />
    </div>
  );
}

function App() {
  return (
    <Router>
      <CartProvider>
        <AppContent />
      </CartProvider>
    </Router>
  );
}

export default App;
