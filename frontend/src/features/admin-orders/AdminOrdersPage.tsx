import { useCallback, useEffect, useState } from 'react';

import {
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  ShoppingBag,
  Clock3,
  IndianRupee,
  Printer,
  X,
  ChefHat,
  FileText,
  TicketPercent,
} from 'lucide-react';

import JsBarcode from 'jsbarcode';

import SectionTitle from '../../components/SectionTitle';
import { api } from '../../services/api';

import './AdminOrdersPage.scss';

// =====================================================
// TYPES
// =====================================================

interface OrderItem {
  menuItem?: string;
  name: string;
  size?: string;
  quantity?: number;
  qty?: number;
  unitPrice?: number;
  discount?: number;
  image?: string;
  prepMinutes?: number;
}

interface OrderCoupon {
  code: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  discountAmount: number;
}

interface Order {
  _id: string;
  orderNumber: string;
  customerName: string;
  tableNumber: string;

  utr?: string;

  items?: OrderItem[];

  subtotal: number;
  itemDiscount?: number;
  coupon?: OrderCoupon | null;

  // Legacy compatibility
  couponCode?: string;
  couponDiscount?: number;

  total: number;
  tax?: number;

  status: string;
  paymentStatus?: string;

  createdAt?: string;

  cookingPreferences?: string[];
  cookingInstructions?: string;
}

interface PopupPosition {
  top: number;
  left: number;
}

type PaymentStatus =
  | 'pending'
  | 'verification'
  | 'paid'
  | 'failed'
  | 'refunded';

const ORDER_STATUSES = [
  'Confirmed',
  'Preparing',
  'Ready for pickup',
  'Completed',
  'Rejected',
];

const PAYMENT_STATUSES: PaymentStatus[] = [
  'pending',
  'verification',
  'paid',
  'failed',
  'refunded',
];

// =====================================================
// RECEIPT SETTINGS
// =====================================================

interface ReceiptSettings {
  shopName?: string;
  address?: string;
  pincode?: string;
  phone?: string;
  gstin?: string;

  width?: '58mm' | '80mm';
  template?: 'classic' | 'modern' | 'compact';

  fontFamily?: string;
  fontSize?: number;
  shopNameSize?: number;

  alignment?: 'left' | 'center' | 'right';
  boldShopName?: boolean;

  showLogo?: boolean;
  showAddress?: boolean;
  showPhone?: boolean;
  showGstin?: boolean;

  showOrderNumber?: boolean;
  showCustomer?: boolean;
  showTable?: boolean;
  showDate?: boolean;

  showItemPrice?: boolean;
  showSubtotal?: boolean;
  showTax?: boolean;
  showTotal?: boolean;
  showPayment?: boolean;
  showBarcode?: boolean;

  barcodeLabel?: string;
  headerMessage?: string;
  thankYouMessage?: string;
  footerMessage?: string;
}

interface SettingsResponse {
  success?: boolean;
  settings?: {
    restaurantName?: string;
    address?: string;
    pincode?: string;
    phone?: string;
    receiptSettings?: ReceiptSettings;
  };
}

const DEFAULT_RECEIPT_SETTINGS: ReceiptSettings = {
  shopName: 'SHRI HARI',
  address: '',
  pincode: '',
  phone: '',
  gstin: '',

  width: '80mm',
  template: 'classic',

  fontFamily: 'Arial',
  fontSize: 12,
  shopNameSize: 20,

  alignment: 'center',
  boldShopName: true,

  showLogo: false,
  showAddress: true,
  showPhone: true,
  showGstin: false,

  showOrderNumber: true,
  showCustomer: true,
  showTable: true,
  showDate: true,

  showItemPrice: true,
  showSubtotal: true,
  showTax: false,
  showTotal: true,
  showPayment: true,
  showBarcode: true,

  barcodeLabel: 'Order reference',
  headerMessage: '',
  thankYouMessage: 'Thank you for visiting!',
  footerMessage: 'Please visit again.',
};

// =====================================================
// HELPERS
// =====================================================

function normalize(value?: string) {
  return String(value || '').trim().toLowerCase();
}

function getCouponCode(order: Order) {
  return order.coupon?.code || order.couponCode || '';
}

function getCouponDiscount(order: Order) {
  return Number(order.coupon?.discountAmount ?? order.couponDiscount ?? 0);
}

function getPaymentValue(status?: string): PaymentStatus {
  const value = normalize(status);

  if (
    ['received', 'verified', 'success', 'successful'].includes(value)
  ) {
    return 'paid';
  }

  if (PAYMENT_STATUSES.includes(value as PaymentStatus)) {
    return value as PaymentStatus;
  }

  return 'pending';
}

function formatPaymentStatus(status?: string) {
  const labels: Record<PaymentStatus, string> = {
    pending: 'Pending',
    verification: 'Verification',
    paid: 'Paid',
    failed: 'Failed',
    refunded: 'Refunded',
  };

  return labels[getPaymentValue(status)];
}

function getQuantity(item: OrderItem) {
  return Number(item.quantity || item.qty || 1);
}

function formatCurrency(value: number) {
  return Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatPrice(value: number) {
  return `₹${formatCurrency(value)}`;
}
function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function safeFont(font?: string) {
  const allowedFonts = [
    'Arial',
    'Courier New',
    'Verdana',
    'Georgia',
    'monospace',
    'sans-serif',
  ];

  return allowedFonts.includes(font || '') ? font! : 'Arial';
}

function getCookingLabel(value: string) {
  const labels: Record<string, string> = {
    regular: 'Regular preparation',
    'less-spicy': 'Less spicy',
    'extra-spicy': 'Extra spicy',
    'less-oil': 'Less oil',
    'extra-crispy': 'Extra crispy',
  };

  return labels[value] || value.replace(/-/g, ' ');
}

// =====================================================
// THERMAL RECEIPT
// =====================================================

function printThermalReceipt(
  order: Order,
  receiptSettings?: ReceiptSettings
) {
  const printWindow = window.open('', '_blank', 'width=420,height=700');

  if (!printWindow) {
    alert('Please allow pop-ups to print the receipt.');
    return;
  }

  const s = {
    ...DEFAULT_RECEIPT_SETTINGS,
    ...(receiptSettings || {}),
  };

  const items = Array.isArray(order.items) ? order.items : [];
  const width = s.width === '58mm' ? '58mm' : '80mm';
  const maxWidth = width === '58mm' ? '54mm' : '76mm';
  const font = safeFont(s.fontFamily);
  const fontSize = Math.max(8, Number(s.fontSize) || 12);
  const shopNameSize = Math.max(12, Number(s.shopNameSize) || 20);

  const alignment = ['left', 'center', 'right'].includes(
    String(s.alignment)
  )
    ? s.alignment
    : 'center';

  const orderDate = order.createdAt
    ? new Date(order.createdAt).toLocaleString('en-IN')
    : new Date().toLocaleString('en-IN');

  const currency = (amount: number) => formatPrice(amount);

  const row = (label: string, value: string) => `
    <div class="line">
      <span>${label}</span>
      <strong>${value}</strong>
    </div>
  `;

  const itemRows = items.length
    ? items
        .map((item) => {
          const quantity = getQuantity(item);
          const unitPrice = Number(item.unitPrice || 0);
          const lineTotal = unitPrice * quantity;

          return `
            <div class="item">
              <div class="item-name">
                ${escapeHtml(item.name || 'Food item')}
                ${item.size ? ` (${escapeHtml(item.size)})` : ''}
              </div>

              <div class="item-details">
                <span>${quantity} × ${currency(unitPrice)}</span>
                ${s.showItemPrice ? `<span>${currency(lineTotal)}</span>` : ''}
              </div>
            </div>
          `;
        })
        .join('')
    : '<div class="empty-items">Item details unavailable</div>';

  let barcodeData = '';

  if (s.showBarcode) {
    try {
      const canvas = document.createElement('canvas');

      JsBarcode(canvas, String(order.orderNumber || order._id), {
        format: 'CODE128',
        width: 1.5,
        height: 42,
        displayValue: true,
        fontSize: 10,
        margin: 2,
        background: '#ffffff',
        lineColor: '#111111',
      });

      barcodeData = canvas.toDataURL('image/png');
    } catch {
      barcodeData = '';
    }
  }

  const shopDetails = [
    s.showAddress && s.address
      ? `<div>${escapeHtml(s.address)}${
          s.pincode ? ` - ${escapeHtml(s.pincode)}` : ''
        }</div>`
      : '',

    s.showPhone && s.phone
      ? `<div>Phone: ${escapeHtml(s.phone)}</div>`
      : '',

    s.showGstin && s.gstin
      ? `<div>GSTIN: ${escapeHtml(s.gstin)}</div>`
      : '',
  ].join('');

  const details = [
    s.showOrderNumber
      ? row('Order No.', escapeHtml(order.orderNumber || order._id))
      : '',

    s.showCustomer
      ? row('Customer', escapeHtml(order.customerName || 'Guest'))
      : '',

    s.showTable
      ? row('Table', escapeHtml(order.tableNumber || '-'))
      : '',

    s.showDate ? row('Date', escapeHtml(orderDate)) : '',
  ]
    .filter(Boolean)
    .join('');

  const subtotal = Number(
    order.subtotal ??
      items.reduce(
        (sum, item) =>
          sum +
          (Number(item.unitPrice || 0) + Number(item.discount || 0)) *
            getQuantity(item),
        0
      )
  );

  const itemDiscount = Number(order.itemDiscount || 0);
  const couponDiscount = getCouponDiscount(order);
  const couponCode = getCouponCode(order);
  const tax = Number(order.tax || 0);
  const total = Number(order.total || 0);
  const paymentStatus = formatPaymentStatus(order.paymentStatus);

  const receiptHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />

        <title>Receipt - ${escapeHtml(order.orderNumber)}</title>

        <style>
          @page {
            size: ${width} auto;
            margin: 2mm;
          }

          * {
            box-sizing: border-box;
          }

          body {
            width: 100%;
            max-width: ${maxWidth};
            margin: 0 auto;
            padding: 2mm;
            color: #111;
            background: #fff;
            font-family: "${font}", sans-serif;
            font-size: ${fontSize}px;
            text-align: ${alignment};
            line-height: 1.4;
          }

          .shop-name {
            font-size: ${shopNameSize}px;
            font-weight: ${s.boldShopName ? 800 : 400};
            line-height: 1.2;
            margin: 0 0 4px;
            overflow-wrap: anywhere;
          }

          .shop-details {
            font-size: ${Math.max(8, fontSize - 1)}px;
          }

          .message {
            white-space: pre-wrap;
            overflow-wrap: anywhere;
            margin: 7px 0;
          }

          .divider {
            border-top: 1px dashed #333;
            margin: 7px 0;
          }

          .section-title {
            font-weight: 800;
            margin: 6px 0;
          }

          .line,
          .item-details,
          .total {
            display: flex;
            justify-content: space-between;
            gap: 6px;
            margin: 4px 0;
            text-align: left;
          }

          .line span,
          .item-name {
            overflow-wrap: anywhere;
          }

          .line strong {
            text-align: right;
            overflow-wrap: anywhere;
          }

          .item {
            margin: 7px 0;
          }

          .item-name {
            font-weight: 700;
          }

          .item-details {
            font-size: ${Math.max(8, fontSize - 1)}px;
          }

          .total {
            border-top: 1px dashed #333;
            border-bottom: 1px dashed #333;
            padding: 7px 0;
            margin-top: 8px;
            font-size: ${fontSize + 2}px;
            font-weight: 800;
          }

          .barcode {
            display: block;
            width: 90%;
            max-height: 65px;
            margin: 8px auto 2px;
            object-fit: contain;
          }

          .barcode-label {
            font-size: 9px;
          }

          .footer {
            margin-top: 9px;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
            font-size: ${Math.max(9, fontSize - 1)}px;
          }

          .compact .divider {
            margin: 4px 0;
          }

          .compact .item {
            margin: 4px 0;
          }

          .modern .shop-name {
            text-transform: uppercase;
            letter-spacing: .4px;
          }

          @media screen {
            body {
              margin: 18px auto;
            }
          }
        </style>
      </head>

      <body class="${escapeHtml(s.template || 'classic')}">
        <header>
          ${
            s.showLogo
              ? '<div style="font-size:24px;margin-bottom:4px">✦</div>'
              : ''
          }

          <h1 class="shop-name">
            ${escapeHtml(s.shopName || 'SHRI HARI')}
          </h1>

          <div class="shop-details">
            ${shopDetails}
          </div>

          ${
            s.headerMessage
              ? `<div class="message">${escapeHtml(s.headerMessage)}</div>`
              : ''
          }
        </header>

        <div class="divider"></div>

        ${
          details
            ? `
              <div class="section-title">ORDER DETAILS</div>
              ${details}
              <div class="divider"></div>
            `
            : ''
        }

        <div class="section-title">ITEMS</div>

        ${itemRows}

        <div class="divider"></div>

        ${s.showSubtotal ? row('Subtotal', currency(subtotal)) : ''}

        ${
          itemDiscount > 0
            ? row('Menu discount', `-${currency(itemDiscount)}`)
            : ''
        }

        ${
          couponDiscount > 0
            ? row(
                couponCode
                  ? `Coupon (${escapeHtml(couponCode)})`
                  : 'Coupon discount',
                `-${currency(couponDiscount)}`
              )
            : ''
        }

        ${s.showTax && tax > 0 ? row('Tax', currency(tax)) : ''}

        ${
          s.showTotal
            ? `
              <div class="total">
                <span>TOTAL</span>
                <strong>${currency(total)}</strong>
              </div>
            `
            : ''
        }

        ${s.showPayment ? row('Payment', escapeHtml(paymentStatus)) : ''}

        ${order.utr ? row('UTR / Reference', escapeHtml(order.utr)) : ''}

        ${row('Order status', escapeHtml(order.status || ''))}

        ${
          barcodeData
            ? `
              <div class="divider"></div>
              <img class="barcode" src="${barcodeData}" />
              <div class="barcode-label">
                ${escapeHtml(s.barcodeLabel || 'Order reference')}
              </div>
            `
            : ''
        }

        <footer class="footer">
          ${
            s.thankYouMessage
              ? `<strong>${escapeHtml(s.thankYouMessage)}</strong>`
              : ''
          }

          ${s.footerMessage ? `<div>${escapeHtml(s.footerMessage)}</div>` : ''}

          <div style="margin-top:6px">
            Powered by Vyntara Technologies
          </div>
        </footer>

        <script>
          window.onload = function () {
            window.focus();

            setTimeout(function () {
              window.print();
            }, 250);
          };

          window.onafterprint = function () {
            window.close();
          };
        </script>
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(receiptHtml);
  printWindow.document.close();
}

// =====================================================
// ADMIN ORDERS PAGE
// =====================================================

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const [updatingPayment, setUpdatingPayment] = useState<string | null>(
    null
  );

  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [selectedCookingOrder, setSelectedCookingOrder] =
    useState<Order | null>(null);
  const [cookingPopupPos, setCookingPopupPos] =
    useState<PopupPosition | null>(null);

  const closeCookingPopup = useCallback(() => {
    setSelectedCookingOrder(null);
    setCookingPopupPos(null);
  }, []);

  const openCookingPopup = (order: Order, buttonEl: HTMLElement) => {
    if (selectedCookingOrder?._id === order._id) {
      closeCookingPopup();
      return;
    }

    const rect = buttonEl.getBoundingClientRect();
    const popupWidth = Math.min(340, window.innerWidth - 24);
    const popupEstimatedHeight = 290;

    const left = Math.min(
      Math.max(12, rect.right - popupWidth),
      window.innerWidth - popupWidth - 12
    );

    const openBelowTop = rect.bottom + 8;
    const top =
      openBelowTop + popupEstimatedHeight > window.innerHeight - 12
        ? Math.max(12, rect.top - popupEstimatedHeight - 8)
        : openBelowTop;

    setSelectedCookingOrder(order);
    setCookingPopupPos({ top, left });
  };

  useEffect(() => {
    if (!selectedCookingOrder) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeCookingPopup();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest('.cooking-modal') ||
        target?.closest('.cooking-details-btn')
      ) {
        return;
      }
      closeCookingPopup();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [selectedCookingOrder, closeCookingPopup]);

  // =====================================================
  // LOAD ORDERS
  // =====================================================

  const loadOrders = useCallback(async (showLoader = false) => {
    try {
      if (showLoader) {
        setLoading(true);
      }

      setError('');

      const data = await api<Order[]>('/orders');

      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load orders.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders(true);

    const interval = window.setInterval(() => {
      loadOrders();
    }, 15000);

    return () => {
      window.clearInterval(interval);
    };
  }, [loadOrders]);

  // =====================================================
  // UPDATE ORDER STATUS
  // =====================================================

  const changeStatus = async (order: Order, status: string) => {
    if (order.status === status) return;

    try {
      setUpdating(order._id);
      setError('');
      setSuccess('');

      const result = await api<{
        success: boolean;
        order: Order;
        message?: string;
      }>(`/orders/${encodeURIComponent(order.orderNumber)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          note: `Status updated to ${status} by admin.`,
        }),
      });

      if (!result.success || !result.order) {
        throw new Error(result.message || 'Status update failed.');
      }

      setOrders((previous) =>
        previous.map((item) => (item._id === order._id ? result.order : item))
      );

      setSuccess(`${order.orderNumber} status updated to ${status}.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update order status.'
      );

      await loadOrders();
    } finally {
      setUpdating(null);
    }
  };

  // =====================================================
  // UPDATE PAYMENT STATUS
  // =====================================================

  const changePaymentStatus = async (
    order: Order,
    paymentStatus: string
  ) => {
    if (getPaymentValue(order.paymentStatus) === paymentStatus) {
      return;
    }

    try {
      setUpdatingPayment(order._id);
      setError('');
      setSuccess('');

      const result = await api<{
        success: boolean;
        order: Order;
        message?: string;
      }>(`/orders/${encodeURIComponent(order.orderNumber)}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({
          paymentStatus,
        }),
      });

      if (!result.success || !result.order) {
        throw new Error(
          result.message || 'Payment status update failed.'
        );
      }

      setOrders((previous) =>
        previous.map((item) => (item._id === order._id ? result.order : item))
      );

      setSuccess(
        `${order.orderNumber} payment marked as ${formatPaymentStatus(
          paymentStatus
        )}.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update payment status.'
      );

      await loadOrders();
    } finally {
      setUpdatingPayment(null);
    }
  };

  // =====================================================
  // PRINT RECEIPT WITH SAVED SETTINGS
  // =====================================================

  const handlePrint = async (order: Order) => {
    try {
      const response = await api<SettingsResponse>('/settings');

      const saved = response.settings?.receiptSettings || {};
      const legacy = response.settings || {};

      printThermalReceipt(order, {
        ...saved,
        shopName: saved.shopName || legacy.restaurantName,
        address: saved.address || legacy.address,
        phone: saved.phone || legacy.phone,
        pincode: saved.pincode || legacy.pincode,
      });
    } catch {
      printThermalReceipt(order);
    }
  };

  // =====================================================
  // FILTER ORDERS
  // =====================================================

  const filteredOrders = orders.filter((order) => {
    const query = search.trim().toLowerCase();

    if (!query) return true;

    const couponCode = getCouponCode(order);

    return (
      order.orderNumber?.toLowerCase().includes(query) ||
      order.customerName?.toLowerCase().includes(query) ||
      order.tableNumber?.toLowerCase().includes(query) ||
      order.utr?.toLowerCase().includes(query) ||
      order.status?.toLowerCase().includes(query) ||
      order.paymentStatus?.toLowerCase().includes(query) ||
      couponCode.toLowerCase().includes(query) ||
      order.cookingInstructions?.toLowerCase().includes(query) ||
      order.cookingPreferences?.some((item) =>
        item.toLowerCase().includes(query)
      )
    );
  });

  // =====================================================
  // SUMMARY
  // =====================================================

  const receivedPayments = orders.filter(
    (order) => getPaymentValue(order.paymentStatus) === 'paid'
  ).length;

  const pendingPayments = orders.filter((order) =>
    ['pending', 'verification'].includes(
      getPaymentValue(order.paymentStatus)
    )
  ).length;

  const failedPayments = orders.filter((order) =>
    ['failed', 'refunded'].includes(
      getPaymentValue(order.paymentStatus)
    )
  ).length;

  const totalRevenue = orders
    .filter((order) => getPaymentValue(order.paymentStatus) === 'paid')
    .reduce((sum, order) => sum + Number(order.total || 0), 0);

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="admin-orders-page">
      <SectionTitle
        eyebrow="ORDER OPERATIONS"
        title="Orders"
        description="Review customer orders, manage payments and track preparation."
      />

      {/* SUMMARY CARDS */}
      <div className="orders-summary-grid">
        <div className="orders-summary-card">
          <div className="summary-card-icon blue">
            <ShoppingBag size={19} />
          </div>

          <div>
            <span>Total orders</span>
            <strong>{orders.length}</strong>
          </div>
        </div>

        <div className="orders-summary-card">
          <div className="summary-card-icon green">
            <CheckCircle2 size={19} />
          </div>

          <div>
            <span>Payments received</span>
            <strong>{receivedPayments}</strong>
          </div>
        </div>

        <div className="orders-summary-card">
          <div className="summary-card-icon orange">
            <Clock3 size={19} />
          </div>

          <div>
            <span>Pending payments</span>
            <strong>{pendingPayments}</strong>
          </div>
        </div>

        <div className="orders-summary-card">
          <div className="summary-card-icon purple">
            <IndianRupee size={19} />
          </div>

          <div>
            <span>Verified revenue</span>
            <strong>₹{formatCurrency(totalRevenue)}</strong>
          </div>
        </div>
      </div>

      {/* ORDERS PANEL */}
      <div className="orders-panel">
        <div className="orders-panel-header">
          <div>
            <h2>All orders</h2>
            <p>{filteredOrders.length} orders displayed</p>
          </div>

          <button
            type="button"
            onClick={() => loadOrders(true)}
            disabled={loading}
            className="order-refresh-btn"
          >
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        {/* SEARCH */}
        <div className="orders-toolbar">
          <div className="orders-search">
            <Search size={17} />

            <input
              type="search"
              placeholder="Search order, customer, table, coupon or UTR..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            {search && (
              <button
                type="button"
                className="clear-orders-search"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <span className="orders-auto-refresh">
            <span className="orders-live-blinker" />
            <span>Auto refresh: 15 sec</span>
          </span>
        </div>

        {/* ALERTS */}
        {error && (
          <div className="orders-alert error" role="alert">
            <AlertCircle size={17} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="orders-alert success" role="status">
            <CheckCircle2 size={17} />
            <span>{success}</span>
          </div>
        )}

        {/* TABLE */}
        {loading ? (
          <div className="orders-empty">
            <RefreshCw size={24} className="spin" />
            <p>Loading orders from database...</p>
          </div>
        ) : (
          <div className="orders-table-wrap">
            <table className="orders-table">
              <thead>
                <tr>
                  <th>Order details</th>
                  <th>Customer</th>
                  <th>Table</th>
                  <th>Payment reference</th>
                  <th>Amount</th>
                  <th>Payment status</th>
                  <th>Order status</th>
                  <th>Cooking details</th>
                  <th>Receipt</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map((order) => {
                  const paymentStatus = formatPaymentStatus(
                    order.paymentStatus
                  );

                  const paymentValue = getPaymentValue(
                    order.paymentStatus
                  );

                  const hasCookingDetails =
                    Boolean(order.cookingInstructions?.trim()) ||
                    Boolean(order.cookingPreferences?.length);

                  const couponDiscount = getCouponDiscount(order);

                  return (
                    <tr key={order._id}>
                      {/* ORDER */}
                      <td>
                        <div className="order-primary">
                          <strong>{order.orderNumber}</strong>

                          <small>
                            {order.createdAt
                              ? new Date(order.createdAt).toLocaleString(
                                  'en-IN'
                                )
                              : 'Date unavailable'}
                          </small>
                        </div>
                      </td>

                      {/* CUSTOMER */}
                      <td>
                        <span className="order-customer">
                          {order.customerName || 'Guest'}
                        </span>
                      </td>

                      {/* TABLE */}
                      <td>
                        <span className="table-number">
                          {order.tableNumber || '-'}
                        </span>
                      </td>

                      {/* UTR */}
                      <td>
                        <span className="order-utr">
                          {order.utr || 'Not provided'}
                        </span>
                      </td>

                      {/* AMOUNT */}
                      <td>
                        <strong className="order-amount">
                          {formatPrice(order.total)}
                        </strong>

                        {couponDiscount > 0 && (
                          <small className="order-discount-label">
                            Coupon: -{formatPrice(couponDiscount)}
                          </small>
                        )}
                      </td>

                      {/* PAYMENT */}
                      <td>
                        <div className="payment-control">
                          <span className={`payment-chip ${paymentValue}`}>
                            <span className="chip-blinker" />
                            {paymentStatus}
                          </span>

                          <select
                            className="payment-select"
                            value={paymentValue}
                            disabled={updatingPayment === order._id}
                            onChange={(event) =>
                              changePaymentStatus(order, event.target.value)
                            }
                            aria-label={`Payment status for ${order.orderNumber}`}
                          >
                            {PAYMENT_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {formatPaymentStatus(status)}
                              </option>
                            ))}
                          </select>

                          {updatingPayment === order._id && (
                            <small className="saving-label">Saving...</small>
                          )}
                        </div>
                      </td>

                      {/* ORDER STATUS */}
                      <td>
                        <div className="order-status-control">
                          <span className="order-status-label">
                            {order.status}
                          </span>

                          <select
                            className="order-status-select"
                            value={order.status}
                            disabled={updating === order._id}
                            onChange={(event) =>
                              changeStatus(order, event.target.value)
                            }
                            aria-label={`Order status for ${order.orderNumber}`}
                          >
                            {!ORDER_STATUSES.includes(order.status) && (
                              <option value={order.status}>
                                {order.status}
                              </option>
                            )}

                            {ORDER_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>

                          {updating === order._id && (
                            <small className="saving-label">Saving...</small>
                          )}
                        </div>
                      </td>

                      {/* COOKING DETAILS */}
                      <td>
                        <button
                          type="button"
                          className={`cooking-details-btn ${
                            hasCookingDetails ? 'has-details' : ''
                          }`}
                          onClick={(event) =>
                            openCookingPopup(order, event.currentTarget)
                          }
                          title="View customer cooking instructions"
                        >
                          <ChefHat size={15} />
                          <span>View details</span>
                        </button>
                      </td>

                      {/* RECEIPT */}
                      <td>
                        <button
                          type="button"
                          className="thermal-print-btn"
                          onClick={() => handlePrint(order)}
                          title={`Print receipt for ${order.orderNumber}`}
                        >
                          <Printer size={15} />
                          <span>Print</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {!filteredOrders.length && (
              <div className="orders-empty">
                <ShoppingBag size={27} />

                <p>
                  {search
                    ? 'No matching orders found.'
                    : 'No orders found in the database.'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* FOOTER */}
        <div className="orders-panel-footer">
          <span>
            Showing {filteredOrders.length} of {orders.length} orders
          </span>

          <span>
            <span className="footer-live-dot" />
            Database synchronized
          </span>
        </div>

        {/* PAYMENT INFORMATION */}
        <div className="orders-payment-footnote">
          <AlertCircle size={15} />

          <span>
            Only orders marked as Paid are included in verified revenue. UTR
            submission alone does not confirm receipt of payment.
          </span>
        </div>

        {failedPayments > 0 && (
          <div className="orders-payment-footnote is-warning">
            <AlertCircle size={15} />

            <span>
              {failedPayments} order payment(s) are marked failed or
              refunded.
            </span>
          </div>
        )}
      </div>

      {/* =====================================================
          SMALL FLOATING COOKING POPUP AT BUTTON POSITION
      ===================================================== */}

      {selectedCookingOrder && cookingPopupPos && (
        <section
          className="cooking-modal"
          role="dialog"
          aria-modal="false"
          aria-labelledby="cooking-modal-heading"
          style={{
            top: `${cookingPopupPos.top}px`,
            left: `${cookingPopupPos.left}px`,
          }}
        >
          <div className="cooking-modal-header">
            <div className="cooking-modal-title">
              <div className="cooking-modal-icon">
                <ChefHat size={17} />
              </div>

              <div>
                <h2 id="cooking-modal-heading">Cooking instructions</h2>

                <p>
                  #{selectedCookingOrder.orderNumber} · Table{' '}
                  {selectedCookingOrder.tableNumber || '-'}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="cooking-modal-close"
              onClick={closeCookingPopup}
              aria-label="Close cooking details"
            >
              <X size={16} />
            </button>
          </div>

          <div className="cooking-modal-body">
            <div className="cooking-order-meta">
              <div>
                <span>Customer</span>
                <strong>{selectedCookingOrder.customerName || 'Guest'}</strong>
              </div>

              <div>
                <span>Table</span>
                <strong>{selectedCookingOrder.tableNumber || '-'}</strong>
              </div>
            </div>

            <div className="cooking-modal-section">
              <div className="cooking-section-heading">
                <ChefHat size={15} />
                <h3>Preparation preferences</h3>
              </div>

              {selectedCookingOrder.cookingPreferences?.length ? (
                <div className="cooking-preference-list">
                  {selectedCookingOrder.cookingPreferences.map(
                    (preference, index) => (
                      <span key={`${preference}-${index}`}>
                        <CheckCircle2 size={13} />
                        {getCookingLabel(preference)}
                      </span>
                    )
                  )}
                </div>
              ) : (
                <p className="cooking-no-details">
                  No special preparation preferences.
                </p>
              )}
            </div>

            <div className="cooking-modal-section">
              <div className="cooking-section-heading">
                <FileText size={15} />
                <h3>Additional instructions</h3>
              </div>

              {selectedCookingOrder.cookingInstructions?.trim() ? (
                <div className="cooking-customer-message">
                  {selectedCookingOrder.cookingInstructions}
                </div>
              ) : (
                <p className="cooking-no-details">
                  No additional instructions provided.
                </p>
              )}
            </div>

            {getCouponCode(selectedCookingOrder) && (
              <div className="cooking-coupon-info">
                <div className="cooking-coupon-icon">
                  <TicketPercent size={15} />
                </div>

                <div>
                  <span>Coupon applied</span>
                  <strong>{getCouponCode(selectedCookingOrder)}</strong>
                </div>

                {getCouponDiscount(selectedCookingOrder) > 0 && (
                  <strong className="cooking-coupon-saving">
                    {formatPrice(getCouponDiscount(selectedCookingOrder))} saved
                  </strong>
                )}
              </div>
            )}
          </div>

          <div className="cooking-modal-footer">
            <button type="button" onClick={closeCookingPopup}>
              Close
            </button>
          </div>
        </section>
      )}
    </div>
  );
}