import {
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

// Layouts
import CustomerLayout from '../layouts/CustomerLayout';
import AdminLayout from '../layouts/AdminLayout';

// Global Components
import PageLoader from '../components/PageLoader';

// Customer Pages
import CustomerLogin from '../features/customer-auth/CustomerLogin';
import MenuPage from '../features/customer-menu/MenuPage';
import CartPage from '../features/cart/CartPage';
import CheckoutPage from '../features/checkout/CheckoutPage';
import PaymentPage from '../features/payments/PaymentPage';
import TrackingPage from '../features/order-tracking/TrackingPage';
import HistoryPage from '../features/order-history/HistoryPage';
import ProfilePage from '../features/profile/ProfilePage';

// Admin Pages
import DashboardPage from '../features/admin-dashboard/DashboardPage';
import AdminMenuPage from '../features/admin-menu/AdminMenuPage';
import AdminOrdersPage from '../features/admin-orders/AdminOrdersPage';
import TrackingBoardPage from '../features/tracking-board/TrackingBoardPage';
import ReportsPage from '../features/reports/ReportsPage';
import TablesPage from '../features/table-management/TablesPage';
import WifiPage from '../features/wifi-management/WifiPage';
import PrinterPage from '../features/printer/PrinterPage';
import SettingsPage from '../features/settings/SettingsPage';

export default function App() {
  return (
    <>
      {/* Global 3-dot loader */}
      <PageLoader />

      <Routes>
        {/* Customer Routes */}
        <Route element={<CustomerLayout />}>
          <Route
            path="/"
            element={<Navigate to="/login" replace />}
          />

          <Route
            path="/login"
            element={<CustomerLogin />}
          />

          <Route
            path="/menu"
            element={<MenuPage />}
          />

          <Route
            path="/cart"
            element={<CartPage />}
          />

          <Route
            path="/checkout"
            element={<CheckoutPage />}
          />

          <Route
            path="/payment"
            element={<PaymentPage />}
          />

          <Route
            path="/tracking/:id"
            element={<TrackingPage />}
          />

          <Route
            path="/history"
            element={<HistoryPage />}
          />

          <Route
            path="/profile"
            element={<ProfilePage />}
          />
        </Route>

        {/* Admin Routes */}
        <Route
          path="/admin"
          element={<AdminLayout />}
        >
          <Route
            index
            element={<DashboardPage />}
          />

          <Route
            path="menu"
            element={<AdminMenuPage />}
          />

          <Route
            path="orders"
            element={<AdminOrdersPage />}
          />

          <Route
            path="tracking"
            element={<TrackingBoardPage />}
          />

          <Route
            path="reports"
            element={<ReportsPage />}
          />

          <Route
            path="tables"
            element={<TablesPage />}
          />

          <Route
            path="wifi"
            element={<WifiPage />}
          />

          <Route
            path="printer"
            element={<PrinterPage />}
          />

          <Route
            path="settings"
            element={<SettingsPage />}
          />
        </Route>

        {/* Unknown Routes */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </>
  );
}