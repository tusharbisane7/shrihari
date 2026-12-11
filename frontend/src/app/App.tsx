import {
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

// =====================================================
// LAYOUTS
// =====================================================

import CustomerLayout from '../layouts/CustomerLayout';
import AdminLayout from '../layouts/AdminLayout';

// =====================================================
// GLOBAL COMPONENTS
// =====================================================

import PageLoader from '../components/PageLoader';

// =====================================================
// CUSTOMER PAGES
// =====================================================

import CustomerLogin from '../features/customer-auth/CustomerLogin';
import MenuPage from '../features/customer-menu/MenuPage';
import CartPage from '../features/cart/CartPage';
import CheckoutPage from '../features/checkout/CheckoutPage';
import PaymentPage from '../features/payments/PaymentPage';
import TrackingPage from '../features/order-tracking/TrackingPage';
import HistoryPage from '../features/order-history/HistoryPage';
import ProfilePage from '../features/profile/ProfilePage';
import AssistantPage from '../features/assistant/AssistantPage';

// =====================================================
// ADMIN PAGES
// =====================================================

import DashboardPage from '../features/admin-dashboard/DashboardPage';
import AdminMenuPage from '../features/admin-menu/AdminMenuPage';
import AdminOrdersPage from '../features/admin-orders/AdminOrdersPage';
import TrackingBoardPage from '../features/tracking-board/TrackingBoardPage';
import CustomerSessionsPage from '../features/admin-sessions/CustomerSessionsPage';
import ReportsPage from '../features/reports/ReportsPage';
import TablesPage from '../features/table-management/TablesPage';
import WifiPage from '../features/wifi-management/WifiPage';
import PrinterPage from '../features/printer/PrinterPage';
import SettingsPage from '../features/settings/SettingsPage';
import CouponsPage from '../features/admin-coupons/CouponsPage';

// =====================================================
// MAIN APP
// =====================================================

export default function App() {
  return (
    <>
      {/* GLOBAL 3-DOT LOADER */}
      <PageLoader />

      <Routes>

        {/* =========================================
            CUSTOMER ROUTES
        ========================================= */}

        <Route element={<CustomerLayout />}>

          {/* CUSTOMER HOME */}
          <Route
            path="/"
            element={
              <Navigate
                to="/login"
                replace
              />
            }
          />

          {/* CUSTOMER LOGIN */}
          <Route
            path="/login"
            element={<CustomerLogin />}
          />

          {/* CUSTOMER MENU */}
          <Route
            path="/menu"
            element={<MenuPage />}
          />

          {/* CART */}
          <Route
            path="/cart"
            element={<CartPage />}
          />

          {/* CHECKOUT */}
          <Route
            path="/checkout"
            element={<CheckoutPage />}
          />

          {/* PAYMENT */}
          <Route
            path="/payment"
            element={<PaymentPage />}
          />

          {/* ORDER TRACKING */}
          <Route
            path="/tracking/:id"
            element={<TrackingPage />}
          />

          {/* ORDER HISTORY */}
          <Route
            path="/history"
            element={<HistoryPage />}
          />

          {/* CUSTOMER PROFILE */}
          <Route
            path="/profile"
            element={<ProfilePage />}
          />

          {/* AI ASSISTANT */}
          <Route
            path="/assistant"
            element={<AssistantPage />}
          />

        </Route>

        {/* =========================================
            ADMIN ROUTES
        ========================================= */}

        <Route
          path="/admin"
          element={<AdminLayout />}
        >

          {/* ADMIN DASHBOARD */}
          <Route
            index
            element={<DashboardPage />}
          />

          {/* MENU MANAGEMENT */}
          <Route
            path="menu"
            element={<AdminMenuPage />}
          />

          {/* ORDER MANAGEMENT */}
          <Route
            path="orders"
            element={<AdminOrdersPage />}
          />

          {/* KITCHEN TRACKING BOARD */}
          <Route
            path="tracking"
            element={<TrackingBoardPage />}
          />

          {/* CUSTOMER SESSIONS */}
          <Route
            path="sessions"
            element={<CustomerSessionsPage />}
          />

          {/* COUPONS & OFFERS */}
          <Route
            path="coupons"
            element={<CouponsPage />}
          />

          {/* REPORTS */}
          <Route
            path="reports"
            element={<ReportsPage />}
          />

          {/* TABLE MANAGEMENT */}
          <Route
            path="tables"
            element={<TablesPage />}
          />

          {/* WI-FI MANAGEMENT */}
          <Route
            path="wifi"
            element={<WifiPage />}
          />

          {/* PRINTER SETTINGS */}
          <Route
            path="printer"
            element={<PrinterPage />}
          />

          {/* RESTAURANT SETTINGS */}
          <Route
            path="settings"
            element={<SettingsPage />}
          />

        </Route>

        {/* =========================================
            UNKNOWN ROUTES
        ========================================= */}

        <Route
          path="*"
          element={
            <Navigate
              to="/"
              replace
            />
          }
        />

      </Routes>
    </>
  );
}