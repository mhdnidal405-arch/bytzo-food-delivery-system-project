import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import { BtzProvider, useBtz } from './context/BtzContext'
import AdminDashboard from './pages/Admin/AdminDashboard'
import AuthPage from './pages/Authentication/AuthPage'
import CategoriesPage from './pages/Categories/CategoriesPage'
import PaymentOrderPage from './pages/Checkout/PaymentOrderPage'
import FoodDetailsPage from './pages/Home/FoodDetailsPage'
import HomePage from './pages/Home/HomePage'
import RestaurantDetailsPage from './pages/Home/RestaurantDetailsPage'
import RestaurantsPage from './pages/Home/RestaurantsPage'
import {
  CustomerOrdersPage,
  CustomerProfilePage,
} from './pages/Orders/CustomerOrdersAndProfile'
import OwnerDashboard from './pages/Owner/OwnerDashboard'

function GlobalToast() {
  const { toastMsg } = useBtz()
  return (
    <div
      className={`bz-global-toast${toastMsg ? ' show' : ''}`}
      role="status"
      aria-live="polite"
    >
      {toastMsg}
    </div>
  )
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public customer browsing & checkout/tracking routes */}
      <Route path="/" element={<HomePage />} />
      <Route path="/restaurants" element={<RestaurantsPage />} />
      <Route path="/categories" element={<CategoriesPage />} />
      <Route path="/restaurants/:shopId" element={<RestaurantDetailsPage />} />
      <Route path="/food/:itemId" element={<FoodDetailsPage />} />
      <Route path="/cart" element={<PaymentOrderPage initialMode="checkout" />} />
      <Route path="/checkout" element={<PaymentOrderPage initialMode="checkout" />} />
      <Route
        path="/order-tracking"
        element={<PaymentOrderPage initialMode="tracking" />}
      />
      <Route
        path="/order-tracking/:orderId"
        element={<PaymentOrderPage initialMode="tracking" />}
      />

      {/* Unified authentication routes */}
      <Route path="/login" element={<AuthPage defaultMode="login" />} />
      <Route path="/register" element={<AuthPage defaultMode="register" />} />

      {/* Customer-protected routes */}
      <Route
        path="/orders"
        element={
          <ProtectedRoute allowedRoles={['customer']}>
            <CustomerOrdersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute allowedRoles={['customer']}>
            <CustomerProfilePage />
          </ProtectedRoute>
        }
      />

      {/* Admin-protected routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <Navigate to="/admin/dashboard" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard initialTab="Orders" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/orders"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard initialTab="Orders" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/restaurants"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard initialTab="Restaurants" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/categories"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard initialTab="Categories" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/foods"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard initialTab="Menu" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/delivery"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard initialTab="Delivery" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/payments"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard initialTab="Payments" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/customers"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard initialTab="Customers" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/requests"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard initialTab="Requests" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/payouts"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard initialTab="Payouts" />
          </ProtectedRoute>
        }
      />

      {/* Owner-protected routes */}
      <Route
        path="/owner"
        element={
          <ProtectedRoute allowedRoles={['owner']}>
            <Navigate to="/owner/dashboard" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/dashboard"
        element={
          <ProtectedRoute allowedRoles={['owner']}>
            <OwnerDashboard initialTab="Orders" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/orders"
        element={
          <ProtectedRoute allowedRoles={['owner']}>
            <OwnerDashboard initialTab="Orders" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/menu"
        element={
          <ProtectedRoute allowedRoles={['owner']}>
            <OwnerDashboard initialTab="Menu & Stock" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/reports"
        element={
          <ProtectedRoute allowedRoles={['owner']}>
            <OwnerDashboard initialTab="Payments & Bills" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/delivery"
        element={
          <ProtectedRoute allowedRoles={['owner']}>
            <OwnerDashboard initialTab="Delivery" />
          </ProtectedRoute>
        }
      />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <BtzProvider>
      <BrowserRouter>
        <AppRoutes />
        <GlobalToast />
      </BrowserRouter>
    </BtzProvider>
  )
}

export default App
