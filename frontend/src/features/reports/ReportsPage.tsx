import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Download,
  ShoppingBag,
  IndianRupee,
  RefreshCw,
  Store,
  Phone,
  MapPin,
  CalendarClock,
  TrendingUp,
  FileDown,
  Clock3,
  AlertCircle,
} from 'lucide-react';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

import SectionTitle from '../../components/SectionTitle';
import { api } from '../../services/api';

import './ReportsPage.scss';

interface OrderItem {
  name?: string;
  size?: string;
  quantity?: number;
  unitPrice?: number;
  discount?: number;
}

type NormalizedPaymentStatus = 'paid' | 'pending' | 'failed';

interface Order {
  _id: string;
  invoiceNo?: string;
  orderNumber: string;
  customerName: string;
  tableNumber: string;
  items: OrderItem[];
  subtotal: number;
  total: number;
  utr?: string;
  paymentStatus: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

interface SettingsResponse {
  success?: boolean;
  settings?: {
    restaurantName?: string;
    address?: string;
    pincode?: string;
    phone?: string;
  };
}

interface ShopDetails {
  restaurantName: string;
  address: string;
  phone: string;
}

interface ReportRow {
  serial: number;
  orderId: string;
  invoiceNo: string;
  customer: string;
  table: string;
  items: string;
  quantity: number;
  subtotal: number;
  amount: number;
  utr: string;
  paymentStatus: string;
  paymentBucket: NormalizedPaymentStatus;
  status: string;
  date: string;
}

const getAmount = (value: unknown): number => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value);
};

const formatDateTime = (value: string | Date): string => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '-';

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
};

const getFileDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const escapeCSV = (value: unknown): string => {
  let text = String(value ?? '');

  // Prevent spreadsheet formula injection.
  if (/^[=+\-@]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
};

const normalize = (value?: string): string => {
  return String(value || '').trim().toLowerCase();
};

// Matches AdminOrdersPage payment status mapping
const getPaymentBucket = (status?: string): NormalizedPaymentStatus => {
  const value = normalize(status);

  if (
    ['paid', 'received', 'verified', 'success', 'successful'].includes(value)
  ) {
    return 'paid';
  }

  if (['failed', 'refunded'].includes(value)) {
    return 'failed';
  }

  return 'pending';
};

const formatPaymentLabel = (status?: string): string => {
  const value = normalize(status);
  const bucket = getPaymentBucket(value);

  if (bucket === 'paid') return 'Paid';
  if (value === 'refunded') return 'Refunded';
  if (value === 'failed') return 'Failed';
  if (value === 'verification') return 'Verification';

  return 'Pending';
};

const isCancelledOrder = (status?: string): boolean => {
  const value = normalize(status);
  return value === 'cancelled' || value === 'rejected';
};

const isConfirmedPaidOrder = (order: Order): boolean => {
  return (
    getPaymentBucket(order.paymentStatus) === 'paid' &&
    !isCancelledOrder(order.status)
  );
};

const getOrderItems = (items: OrderItem[] = []): string => {
  return items
    .map((item) => {
      const name = item.name || 'Item';
      const quantity = getAmount(item.quantity) || 1;
      const size = item.size ? ` (${item.size})` : '';

      return `${name}${size} x${quantity}`;
    })
    .join(', ');
};

const getTotalQuantity = (items: OrderItem[] = []): number => {
  return items.reduce(
    (sum, item) => sum + getAmount(item.quantity),
    0
  );
};

export default function ReportsPage() {
  const [orders, setOrders] = useState<Order[]>([]);

  const [shop, setShop] = useState<ShopDetails>({
    restaurantName: 'SHRI HARI',
    address: '',
    phone: '',
  });

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState('');

  // =====================================================
  // FETCH ORDERS FROM MONGODB
  // =====================================================

  const fetchOrders = useCallback(async () => {
    const response = await api<Order[]>('/orders');

    if (!Array.isArray(response)) {
      throw new Error('Invalid orders response received from server.');
    }

    setOrders(response);
  }, []);

  // =====================================================
  // INITIAL DATA LOAD
  // =====================================================

  useEffect(() => {
    let active = true;

    const loadReports = async () => {
      setLoading(true);
      setError('');

      const [ordersResult, settingsResult] = await Promise.allSettled([
        api<Order[]>('/orders'),
        api<SettingsResponse>('/settings'),
      ]);

      if (!active) return;

      if (ordersResult.status === 'fulfilled') {
        if (Array.isArray(ordersResult.value)) {
          setOrders(ordersResult.value);
        } else {
          setError('Invalid orders response received from server.');
        }
      } else {
        console.error('Unable to load orders:', ordersResult.reason);
        setError(
          ordersResult.reason instanceof Error
            ? ordersResult.reason.message
            : 'Unable to load orders from server.'
        );
      }

      if (settingsResult.status === 'fulfilled') {
        const settings = settingsResult.value.settings || {};

        setShop({
          restaurantName:
            settings.restaurantName?.trim() || 'SHRI HARI',
          address: [
            settings.address?.trim(),
            settings.pincode?.trim(),
          ]
            .filter(Boolean)
            .join(', '),
          phone: settings.phone?.trim() || '',
        });
      } else {
        console.error(
          'Unable to load restaurant details:',
          settingsResult.reason
        );
      }

      if (active) setLoading(false);
    };

    loadReports();

    return () => {
      active = false;
    };
  }, []);

  // =====================================================
  // CALCULATE PAYMENT & ORDER STATISTICS (MATCHING ORDERS PAGE)
  // =====================================================

  const paidOrders = useMemo(() => {
    return orders.filter(isConfirmedPaidOrder);
  }, [orders]);

  const pendingPaymentOrders = useMemo(() => {
    return orders.filter(
      (order) =>
        !isCancelledOrder(order.status) &&
        getPaymentBucket(order.paymentStatus) === 'pending'
    );
  }, [orders]);

  const failedPaymentOrders = useMemo(() => {
    return orders.filter(
      (order) => getPaymentBucket(order.paymentStatus) === 'failed'
    );
  }, [orders]);

  const totalRevenue = useMemo(() => {
    return paidOrders.reduce(
      (sum, order) => sum + getAmount(order.total),
      0
    );
  }, [paidOrders]);

  const pendingAmount = useMemo(() => {
    return pendingPaymentOrders.reduce(
      (sum, order) => sum + getAmount(order.total),
      0
    );
  }, [pendingPaymentOrders]);

  const averageOrder = paidOrders.length
    ? totalRevenue / paidOrders.length
    : 0;

  // =====================================================
  // REFRESH REPORTS
  // =====================================================

  const refreshReports = async () => {
    try {
      setLoading(true);
      setError('');

      await fetchOrders();
    } catch (err) {
      console.error('Unable to refresh reports:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to refresh orders.'
      );
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // FORMAT REPORT ROWS
  // =====================================================

  const getReportRows = (): ReportRow[] => {
    return orders.map((order, index) => {
      const bucket = getPaymentBucket(order.paymentStatus);

      return {
        serial: index + 1,
        orderId: order.orderNumber || order._id || `ORDER-${index + 1}`,
        invoiceNo: order.invoiceNo || '-',
        customer: order.customerName || 'Guest',
        table: order.tableNumber || '-',
        items: getOrderItems(order.items),
        quantity: getTotalQuantity(order.items),
        subtotal: getAmount(order.subtotal),
        amount: getAmount(order.total),
        utr: order.utr || 'Not provided',
        paymentStatus: formatPaymentLabel(order.paymentStatus),
        paymentBucket: bucket,
        status: order.status || 'Unknown',
        date: formatDateTime(order.createdAt),
      };
    });
  };

  // =====================================================
  // PDF EXPORT
  // =====================================================

  const exportPDF = () => {
    try {
      setExporting('pdf');

      const generatedAt = new Date();

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = doc.internal.pageSize.getWidth();

      doc.setFillColor(20, 25, 23);
      doc.rect(0, 0, pageWidth, 43, 'F');

      doc.setFillColor(247, 203, 69);
      doc.rect(0, 41, pageWidth, 2.5, 'F');

      doc.setTextColor(247, 203, 69);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(19);
      doc.text(shop.restaurantName, 14, 15);

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);

      doc.text(shop.address || 'Address not configured', 14, 23);
      doc.text(`Phone: ${shop.phone || 'Not configured'}`, 14, 29);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('SALES, PAYMENTS & ORDERS REPORT', 14, 38);

      doc.setTextColor(20, 23, 26);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('REPORT SUMMARY', 14, 54);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);

      doc.text(`Generated: ${formatDateTime(generatedAt)}`, 14, 62);
      doc.text(`Total orders: ${orders.length}`, 14, 69);
      doc.text(
        `Paid orders: ${paidOrders.length} (INR ${totalRevenue.toFixed(2)})`,
        14,
        76
      );
      doc.text(
        `Pending payments: ${pendingPaymentOrders.length} (INR ${pendingAmount.toFixed(2)})`,
        14,
        83
      );

      doc.text(
        `Confirmed revenue: INR ${totalRevenue.toFixed(2)}`,
        130,
        62
      );
      doc.text(
        `Average paid order: INR ${averageOrder.toFixed(2)}`,
        130,
        69
      );
      doc.text(
        `Failed / Refunded: ${failedPaymentOrders.length}`,
        130,
        76
      );

      autoTable(doc, {
        startY: 93,
        head: [[
          '#',
          'Order ID',
          'Customer',
          'Table',
          'Items',
          'Amount (INR)',
          'Payment',
          'Order Status',
          'UTR',
          'Order Date',
        ]],
        body: getReportRows().map((row) => [
          row.serial,
          row.orderId,
          row.customer,
          row.table,
          row.items,
          row.amount.toFixed(2),
          row.paymentStatus,
          row.status,
          row.utr,
          row.date,
        ]),
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 7,
          cellPadding: 2.5,
          textColor: [20, 23, 26],
          lineColor: [226, 234, 228],
          lineWidth: 0.2,
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [12, 131, 31],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          4: { cellWidth: 42 },
        },
        margin: {
          left: 10,
          right: 10,
          bottom: 18,
        },
      });

      const pageCount = doc.getNumberOfPages();

      for (let page = 1; page <= pageCount; page++) {
        doc.setPage(page);

        const pageHeight = doc.internal.pageSize.getHeight();

        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);

        doc.text(
          `Generated by ${shop.restaurantName}`,
          14,
          pageHeight - 8
        );

        doc.text(
          `Page ${page} of ${pageCount}`,
          pageWidth - 14,
          pageHeight - 8,
          { align: 'right' }
        );
      }

      doc.save(
        `${shop.restaurantName.replace(/[^a-z0-9]/gi, '_')}_Report_${getFileDate(generatedAt)}.pdf`
      );
    } catch (err) {
      console.error('PDF export failed:', err);
      alert('Unable to generate PDF. Please try again.');
    } finally {
      setExporting('');
    }
  };

  // =====================================================
  // EXCEL EXPORT
  // =====================================================

  const exportExcel = () => {
    try {
      setExporting('excel');

      const generatedAt = new Date();
      const workbook = XLSX.utils.book_new();

      const summaryData = [
        [shop.restaurantName],
        ['RESTAURANT BUSINESS & PAYMENT REPORT'],
        [],
        ['Restaurant Details', 'Information'],
        ['Restaurant Name', shop.restaurantName],
        ['Address', shop.address || 'Not configured'],
        ['Phone Number', shop.phone || 'Not configured'],
        ['Report Generated At', formatDateTime(generatedAt)],
        [],
        ['Sales & Payment Summary', 'Value'],
        ['Total Orders', orders.length],
        ['Paid Orders', paidOrders.length],
        ['Pending Payments', pendingPaymentOrders.length],
        ['Pending Amount (INR)', pendingAmount],
        ['Failed / Refunded Payments', failedPaymentOrders.length],
        ['Confirmed Revenue (INR)', totalRevenue],
        ['Average Paid Order (INR)', averageOrder],
        [],
        ['Report Information', 'Details'],
        ['Currency', 'INR'],
        ['Revenue Rule', 'Paid/Received orders excluding cancelled/rejected orders'],
        ['Data Source', 'MongoDB - SHRI HARI backend'],
      ];

      const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);

      summarySheet['!cols'] = [{ wch: 32 }, { wch: 44 }];

      summarySheet['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 1 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 1 } },
      ];

      XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

      const orderData = getReportRows().map((row) => ({
        'Sr. No.': row.serial,
        'Order ID': row.orderId,
        'Invoice Number': row.invoiceNo,
        'Customer Name': row.customer,
        'Table Number': row.table,
        Items: row.items,
        'Total Quantity': row.quantity,
        'Subtotal (INR)': row.subtotal,
        'Total Amount (INR)': row.amount,
        'UTR / Reference': row.utr,
        'Payment Status': row.paymentStatus,
        'Order Status': row.status,
        'Order Date': row.date,
      }));

      const ordersSheet = XLSX.utils.json_to_sheet(orderData);

      ordersSheet['!cols'] = [
        { wch: 10 },
        { wch: 20 },
        { wch: 20 },
        { wch: 24 },
        { wch: 14 },
        { wch: 45 },
        { wch: 15 },
        { wch: 18 },
        { wch: 20 },
        { wch: 22 },
        { wch: 18 },
        { wch: 20 },
        { wch: 25 },
      ];

      XLSX.utils.book_append_sheet(workbook, ordersSheet, 'Orders');

      workbook.Props = {
        Title: `${shop.restaurantName} Business Report`,
        Subject: 'Restaurant sales, payment and order report',
        Author: shop.restaurantName,
        CreatedDate: generatedAt,
      };

      XLSX.writeFile(
        workbook,
        `${shop.restaurantName.replace(/[^a-z0-9]/gi, '_')}_Report_${getFileDate(generatedAt)}.xlsx`
      );
    } catch (err) {
      console.error('Excel export failed:', err);
      alert('Unable to generate Excel file. Please try again.');
    } finally {
      setExporting('');
    }
  };

  // =====================================================
  // CSV EXPORT
  // =====================================================

  const exportCSV = () => {
    try {
      setExporting('csv');

      const generatedAt = new Date();

      const headings = [
        'Order ID',
        'Invoice Number',
        'Customer',
        'Table',
        'Items',
        'Quantity',
        'Subtotal',
        'Total Amount',
        'UTR',
        'Payment Status',
        'Order Status',
        'Date',
      ];

      const rows = getReportRows().map((row) => [
        row.orderId,
        row.invoiceNo,
        row.customer,
        row.table,
        row.items,
        row.quantity,
        row.subtotal,
        row.amount,
        row.utr,
        row.paymentStatus,
        row.status,
        row.date,
      ]);

      const csv = [
        [shop.restaurantName],
        [`Address: ${shop.address}`],
        [`Phone: ${shop.phone}`],
        [`Generated: ${formatDateTime(generatedAt)}`],
        [`Total Orders: ${orders.length}`],
        [`Paid Orders: ${paidOrders.length}`],
        [`Pending Payments: ${pendingPaymentOrders.length}`],
        [`Failed/Refunded: ${failedPaymentOrders.length}`],
        [`Confirmed Revenue (INR): ${totalRevenue.toFixed(2)}`],
        [],
        headings,
        ...rows,
      ]
        .map((row) => row.map(escapeCSV).join(','))
        .join('\n');

      const blob = new Blob(['\uFEFF', csv], {
        type: 'text/csv;charset=utf-8;',
      });

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');

      anchor.href = url;
      anchor.download = `${shop.restaurantName.replace(/[^a-z0-9]/gi, '_')}_Report_${getFileDate(generatedAt)}.csv`;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('CSV export failed:', err);
      alert('Unable to generate CSV file. Please try again.');
    } finally {
      setExporting('');
    }
  };

  return (
    <div className="page-wrap reports-page">
      <SectionTitle
        eyebrow="ANALYTICS & EXPORTS"
        title="Reports & exports"
        description="Track restaurant performance, payment status and download business reports."
      />

      {/* RESTAURANT INFORMATION BANNER */}
      <section className="report-business-card">
        <div className="report-business-icon">
          <Store size={22} />
        </div>

        <div className="report-business-info">
          <div className="report-live-tag">
            <span className="report-live-blinker" />
            <span>RESTAURANT INFORMATION</span>
          </div>
          <h3>{shop.restaurantName}</h3>

          <div className="report-business-meta">
            <span>
              <MapPin size={14} />
              {shop.address || 'Address not configured'}
            </span>

            <span>
              <Phone size={14} />
              {shop.phone || 'Phone not configured'}
            </span>
          </div>
        </div>

        <button
          className="report-refresh-button"
          type="button"
          onClick={refreshReports}
          disabled={loading}
          title="Refresh orders from backend"
        >
          <RefreshCw
            size={15}
            className={loading ? 'report-spin' : ''}
          />
          <span>{loading ? 'Loading...' : 'Refresh'}</span>
        </button>
      </section>

      {/* ERROR */}
      {error && (
        <div className="report-error" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
          <button type="button" onClick={refreshReports}>
            Try again
          </button>
        </div>
      )}

      {/* STATISTICS */}
      <div className="report-stats-grid">
        <div className="report-stat-card">
          <div className="report-stat-top">
            <span>Total orders</span>
            <div className="report-stat-icon orders">
              <ShoppingBag size={19} />
            </div>
          </div>

          <h2>{orders.length}</h2>
          <small>Orders fetched from database</small>
        </div>

        <div className="report-stat-card is-revenue">
          <div className="report-stat-top">
            <span>Confirmed revenue</span>
            <div className="report-stat-icon revenue">
              <IndianRupee size={19} />
            </div>
          </div>

          <h2>{formatCurrency(totalRevenue)}</h2>
          <small>{paidOrders.length} paid orders verified</small>
        </div>

        <div className="report-stat-card">
          <div className="report-stat-top">
            <span>Average paid order</span>
            <div className="report-stat-icon average">
              <TrendingUp size={19} />
            </div>
          </div>

          <h2>{formatCurrency(averageOrder)}</h2>
          <small>
            {pendingPaymentOrders.length} payments awaiting confirmation
          </small>
        </div>
      </div>

      {/* PAYMENT BREAKDOWN STRIP (MATCHING ORDERS PAGE) */}
      <section className="report-payment-breakdown">
        <div className="payment-breakdown-item paid">
          <span className="breakdown-dot" />
          <div>
            <small>Paid / Received</small>
            <strong>
              {paidOrders.length} orders · {formatCurrency(totalRevenue)}
            </strong>
          </div>
        </div>

        <div className="payment-breakdown-item pending">
          <span className="breakdown-dot" />
          <div>
            <small>Pending / Verification</small>
            <strong>
              {pendingPaymentOrders.length} orders ·{' '}
              {formatCurrency(pendingAmount)}
            </strong>
          </div>
        </div>

        <div className="payment-breakdown-item failed">
          <span className="breakdown-dot" />
          <div>
            <small>Failed / Refunded</small>
            <strong>{failedPaymentOrders.length} orders</strong>
          </div>
        </div>
      </section>

      {/* EXPORT SECTION */}
      <section className="report-export-section">
        <div className="report-section-heading">
          <div>
            <span>DOWNLOAD CENTER</span>
            <h3>Export your reports</h3>
            <p>Download live restaurant data from your backend.</p>
          </div>

          <div className="report-export-count">{orders.length} records</div>
        </div>

        <div className="report-export-grid">
          {/* PDF */}
          <div className="report-export-card">
            <div className="report-export-card-top">
              <div className="report-file-icon pdf">
                <FileText size={21} />
              </div>

              <span className="report-file-tag">PDF</span>
            </div>

            <h4>PDF Report</h4>

            <p>
              Printable report with restaurant details, confirmed revenue,
              payment information and order records.
            </p>

            <button
              type="button"
              className="report-download-button primary"
              onClick={exportPDF}
              disabled={!!exporting || loading || !!error}
            >
              <Download size={16} />
              <span>
                {exporting === 'pdf' ? 'Generating...' : 'Download PDF'}
              </span>
            </button>
          </div>

          {/* EXCEL */}
          <div className="report-export-card">
            <div className="report-export-card-top">
              <div className="report-file-icon excel">
                <FileSpreadsheet size={21} />
              </div>

              <span className="report-file-tag">XLSX</span>
            </div>

            <h4>Excel Workbook</h4>

            <p>
              Summary and detailed order sheets with customer, table, items,
              payment and revenue information.
            </p>

            <button
              type="button"
              className="report-download-button"
              onClick={exportExcel}
              disabled={!!exporting || loading || !!error}
            >
              <Download size={16} />
              <span>
                {exporting === 'excel' ? 'Generating...' : 'Download Excel'}
              </span>
            </button>
          </div>

          {/* CSV */}
          <div className="report-export-card">
            <div className="report-export-card-top">
              <div className="report-file-icon csv">
                <FileDown size={21} />
              </div>

              <span className="report-file-tag">CSV</span>
            </div>

            <h4>CSV Data</h4>

            <p>
              Lightweight order data export compatible with spreadsheet
              applications.
            </p>

            <button
              type="button"
              className="report-download-button"
              onClick={exportCSV}
              disabled={!!exporting || loading || !!error}
            >
              <Download size={16} />
              <span>
                {exporting === 'csv' ? 'Generating...' : 'Download CSV'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* PAYMENT & TIMESTAMP FOOTNOTES */}
      <div className="report-information">
        <div className="report-information-icon">
          <CalendarClock size={19} />
        </div>

        <div>
          <b>Payment accounting & report timestamp</b>
          <p>
            Only orders marked as Paid/Received (and not cancelled/rejected)
            are counted in confirmed revenue. Every exported file includes
            restaurant details, payment breakdown, and generation timestamp.
          </p>
        </div>
      </div>

      {failedPaymentOrders.length > 0 && (
        <div className="report-warning-note">
          <Clock3 size={15} />
          <span>
            {failedPaymentOrders.length} order payment(s) are marked failed or
            refunded and excluded from revenue.
          </span>
        </div>
      )}

      {loading && (
        <div className="report-loading">
          <RefreshCw size={16} className="report-spin" />
          <span>Loading orders from database...</span>
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="report-loading">
          No orders found in your database yet.
        </div>
      )}
    </div>
  );
}