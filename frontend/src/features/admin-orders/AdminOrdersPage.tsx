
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
} from 'lucide-react';
import JsBarcode from 'jsbarcode';

import SectionTitle from '../../components/SectionTitle';
import { api } from '../../services/api';
import './AdminOrdersPage.scss';

interface OrderItem {
  name: string;
  size?: string;
  quantity?: number;
  qty?: number;
  unitPrice?: number;
  discount?: number;
}

interface Order {
  _id: string;
  orderNumber: string;
  customerName: string;
  tableNumber: string;
  utr?: string;
  items?: OrderItem[];
  total: number;
  subtotal?: number;
  tax?: number;
  status: string;
  paymentStatus?: string;
  createdAt?: string;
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
  shopName: 'QR Dine Restaurant',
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

function normalize(value?: string) {
  return String(value || '').trim().toLowerCase();
}

function getPaymentValue(status?: string): PaymentStatus {
  const value = normalize(status);

  if (['received', 'verified', 'success', 'successful'].includes(value)) {
    return 'paid';
  }

  if (
    PAYMENT_STATUSES.includes(value as PaymentStatus)
  ) {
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
    maximumFractionDigits: 2,
  });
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

  return allowedFonts.includes(font || '')
    ? font!
    : 'Arial';
}

// =====================================================
// THERMAL RECEIPT
// =====================================================

function printThermalReceipt(
  order: Order,
  receiptSettings?: ReceiptSettings
) {
  const printWindow = window.open(
    '',
    '_blank',
    'width=420,height=700'
  );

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
  const shopNameSize = Math.max(
    12,
    Number(s.shopNameSize) || 20
  );

  const alignment = ['left', 'center', 'right'].includes(
    String(s.alignment)
  )
    ? s.alignment
    : 'center';

  const orderDate = order.createdAt
    ? new Date(order.createdAt).toLocaleString('en-IN')
    : new Date().toLocaleString('en-IN');

  const currency = (amount: number) =>
    `₹${formatCurrency(amount)}`;

  const row = (label: string, value: string) => `
    <div class="line">
      <span>${label}</span>
      <strong>${value}</strong>
    </div>
  `;

  // Item list
  const itemRows = items.length
    ? items.map((item) => {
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
              ${
                s.showItemPrice
                  ? `<span>${currency(lineTotal)}</span>`
                  : ''
              }
            </div>
          </div>
        `;
      }).join('')
    : '<div class="empty-items">Item details unavailable</div>';

  // Generate barcode with actual order number
  let barcodeData = '';

  if (s.showBarcode) {
    try {
      const canvas = document.createElement('canvas');

      JsBarcode(
        canvas,
        String(order.orderNumber || order._id),
        {
          format: 'CODE128',
          width: 1.5,
          height: 42,
          displayValue: true,
          fontSize: 10,
          margin: 2,
          background: '#ffffff',
          lineColor: '#111111',
        }
      );

      barcodeData = canvas.toDataURL('image/png');
    } catch {
      barcodeData = '';
    }
  }

  // Restaurant details
  const shopDetails = [
    s.showAddress && s.address
      ? `<div>${escapeHtml(s.address)}${
          s.pincode
            ? ` - ${escapeHtml(s.pincode)}`
            : ''
        }</div>`
      : '',

    s.showPhone && s.phone
      ? `<div>Phone: ${escapeHtml(s.phone)}</div>`
      : '',

    s.showGstin && s.gstin
      ? `<div>GSTIN: ${escapeHtml(s.gstin)}</div>`
      : '',
  ].join('');

  // Order details
  const details = [
    s.showOrderNumber
      ? row(
          'Order No.',
          escapeHtml(order.orderNumber || order._id)
        )
      : '',

    s.showCustomer
      ? row(
          'Customer',
          escapeHtml(order.customerName || 'Guest')
        )
      : '',

    s.showTable
      ? row(
          'Table',
          escapeHtml(order.tableNumber || '-')
        )
      : '',

    s.showDate
      ? row('Date', escapeHtml(orderDate))
      : '',
  ].filter(Boolean).join('');

  const subtotal = Number(
    order.subtotal ??
      items.reduce(
        (sum, item) =>
          sum +
          Number(item.unitPrice || 0) * getQuantity(item),
        0
      )
  );

  const tax = Number(order.tax || 0);
  const total = Number(order.total || 0);

  const paymentStatus = formatPaymentStatus(
    order.paymentStatus
  );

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
            ${escapeHtml(s.shopName || 'Restaurant')}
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

        ${
          s.showSubtotal
            ? row('Subtotal', currency(subtotal))
            : ''
        }

        ${
          s.showTax && tax > 0
            ? row('Tax', currency(tax))
            : ''
        }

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

        ${
          s.showPayment
            ? row('Payment', escapeHtml(paymentStatus))
            : ''
        }

        ${
          order.utr
            ? row('UTR / Reference', escapeHtml(order.utr))
            : ''
        }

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

          ${
            s.footerMessage
              ? `<div>${escapeHtml(s.footerMessage)}</div>`
              : ''
          }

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
  const [updatingPayment, setUpdatingPayment] =
    useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // =====================================================
  // LOAD ORDERS
  // =====================================================

  const loadOrders = useCallback(
    async (showLoader = false) => {
      try {
        if (showLoader) setLoading(true);

        setError('');

        const data = await api<Order[]>('/orders');

        setOrders(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load orders.'
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadOrders(true);

    const interval = window.setInterval(() => {
      loadOrders();
    }, 15000);

    return () => window.clearInterval(interval);
  }, [loadOrders]);

  // =====================================================
  // UPDATE ORDER STATUS
  // =====================================================

  const changeStatus = async (
    order: Order,
    status: string
  ) => {
    if (order.status === status) return;

    try {
      setUpdating(order._id);
      setError('');
      setSuccess('');

      const result = await api<{
        success: boolean;
        order: Order;
        message?: string;
      }>(
        `/orders/${encodeURIComponent(order.orderNumber)}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status,
            note: `Status updated to ${status} by admin.`,
          }),
        }
      );

      if (!result.success || !result.order) {
        throw new Error(
          result.message || 'Status update failed.'
        );
      }

      setOrders(previous =>
        previous.map(item =>
          item._id === order._id ? result.order : item
        )
      );

      setSuccess(
        `${order.orderNumber} status updated to ${status}.`
      );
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
      }>(
        `/orders/${encodeURIComponent(order.orderNumber)}/payment`,
        {
          method: 'PATCH',
          body: JSON.stringify({ paymentStatus }),
        }
      );

      if (!result.success || !result.order) {
        throw new Error(
          result.message || 'Payment status update failed.'
        );
      }

      setOrders(previous =>
        previous.map(item =>
          item._id === order._id ? result.order : item
        )
      );

      setSuccess(
        `${order.orderNumber} payment marked as ${formatPaymentStatus(paymentStatus)}.`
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
        shopName:
          saved.shopName || legacy.restaurantName,
        address:
          saved.address || legacy.address,
        phone:
          saved.phone || legacy.phone,
        pincode:
          saved.pincode || legacy.pincode,
      });
    } catch {
      // If settings request fails, still allow printing
      // with the default receipt configuration.
      printThermalReceipt(order);
    }
  };

  // =====================================================
  // FILTER ORDERS
  // =====================================================

  const filteredOrders = orders.filter(order => {
    const query = search.trim().toLowerCase();

    if (!query) return true;

    return (
      order.orderNumber?.toLowerCase().includes(query) ||
      order.customerName?.toLowerCase().includes(query) ||
      order.tableNumber?.toLowerCase().includes(query) ||
      order.utr?.toLowerCase().includes(query) ||
      order.status?.toLowerCase().includes(query) ||
      order.paymentStatus?.toLowerCase().includes(query)
    );
  });

  // =====================================================
  // SUMMARY
  // =====================================================

  const receivedPayments = orders.filter(order =>
    getPaymentValue(order.paymentStatus) === 'paid'
  ).length;

  const pendingPayments = orders.filter(order =>
    ['pending', 'verification'].includes(
      getPaymentValue(order.paymentStatus)
    )
  ).length;

  const failedPayments = orders.filter(order =>
    ['failed', 'refunded'].includes(
      getPaymentValue(order.paymentStatus)
    )
  ).length;

  const totalRevenue = orders
    .filter(order =>
      getPaymentValue(order.paymentStatus) === 'paid'
    )
    .reduce(
      (sum, order) => sum + Number(order.total || 0),
      0
    );

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="admin-orders-page">
      <SectionTitle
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
            <RefreshCw
              size={16}
              className={loading ? 'spin' : ''}
            />
            Refresh
          </button>
        </div>

        {/* SEARCH */}

        <div className="orders-toolbar">
          <div className="orders-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search order, customer, table or UTR..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>

          <span className="orders-auto-refresh">
            <span />
            Auto refresh: 15 sec
          </span>
        </div>

        {/* ALERTS */}

        {error && (
          <div className="orders-alert error">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {success && (
          <div className="orders-alert success">
            <CheckCircle2 size={17} />
            {success}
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
                  <th>Receipt</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map(order => {
                  const paymentStatus = formatPaymentStatus(
                    order.paymentStatus
                  );

                  const paymentValue = getPaymentValue(
                    order.paymentStatus
                  );

                  return (
                    <tr key={order._id}>
                      {/* ORDER */}

                      <td>
                        <div className="order-primary">
                          <strong>{order.orderNumber}</strong>

                          <small>
                            {order.createdAt
                              ? new Date(order.createdAt).toLocaleString()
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
                          ₹{formatCurrency(order.total)}
                        </strong>
                      </td>

                      {/* PAYMENT */}

                      <td>
                        <div className="payment-control">
                          <span
                            className={`payment-chip ${paymentValue}`}
                          >
                            <span />
                            {paymentStatus}
                          </span>

                          <select
                            className="payment-select"
                            value={paymentValue}
                            disabled={
                              updatingPayment === order._id
                            }
                            onChange={event =>
                              changePaymentStatus(
                                order,
                                event.target.value
                              )
                            }
                            aria-label={`Payment status for ${order.orderNumber}`}
                          >
                            {PAYMENT_STATUSES.map(status => (
                              <option
                                key={status}
                                value={status}
                              >
                                {formatPaymentStatus(status)}
                              </option>
                            ))}
                          </select>

                          {updatingPayment === order._id && (
                            <small className="saving-label">
                              Saving...
                            </small>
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
                            onChange={event =>
                              changeStatus(
                                order,
                                event.target.value
                              )
                            }
                            aria-label={`Order status for ${order.orderNumber}`}
                          >
                            {!ORDER_STATUSES.includes(
                              order.status
                            ) && (
                              <option value={order.status}>
                                {order.status}
                              </option>
                            )}

                            {ORDER_STATUSES.map(status => (
                              <option
                                key={status}
                                value={status}
                              >
                                {status}
                              </option>
                            ))}
                          </select>

                          {updating === order._id && (
                            <small className="saving-label">
                              Saving...
                            </small>
                          )}
                        </div>
                      </td>

                      {/* THERMAL RECEIPT */}

                      <td>
                        <button
                          type="button"
                          className="thermal-print-btn"
                          onClick={() => handlePrint(order)}
                          title={`Print receipt for ${order.orderNumber}`}
                        >
                          <Printer size={16} />
                          <span>Print</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* EMPTY STATE */}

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
          Only orders marked as Paid are included in verified
          revenue. UTR submission alone does not confirm receipt
          of payment.
        </div>

        {failedPayments > 0 && (
          <div className="orders-payment-footnote">
            <AlertCircle size={15} />
            {failedPayments} order payment(s) are marked failed
            or refunded.
          </div>
        )}
      </div>
    </div>
  );
}
