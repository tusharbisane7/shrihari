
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
  paymentStatus:
    | 'pending'
    | 'verification'
    | 'received'
    | 'paid'
    | 'failed'
    | 'refunded';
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

const isCancelled = (status: string): boolean => {
  return status.trim().toLowerCase() === 'cancelled';
};

const isPaidOrder = (order: Order): boolean => {
  return (
    order.paymentStatus?.toLowerCase() === 'paid' &&
    !isCancelled(order.status || '')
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
    restaurantName: 'QR Dine',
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
            settings.restaurantName?.trim() || 'QR Dine',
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
  // CALCULATE REPORT STATISTICS
  // =====================================================

  const paidOrders = useMemo(() => {
    return orders.filter(isPaidOrder);
  }, [orders]);

  const totalRevenue = useMemo(() => {
    return paidOrders.reduce(
      (sum, order) => sum + getAmount(order.total),
      0
    );
  }, [paidOrders]);

  const averageOrder = paidOrders.length
    ? totalRevenue / paidOrders.length
    : 0;

  const pendingPayments = useMemo(() => {
    return orders.filter((order) => {
      const payment = order.paymentStatus?.toLowerCase();

      return (
        payment === 'pending' ||
        payment === 'verification' ||
        payment === 'received'
      );
    }).length;
  }, [orders]);

  // =====================================================
  // REFRESH REPORTS
  // =====================================================

  const refreshReports = async () => {
    try {
      setLoading(true);
      setError('');

      await fetchOrders();
    } catch (error) {
      console.error('Unable to refresh reports:', error);

      setError(
        error instanceof Error
          ? error.message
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
    return orders.map((order, index) => ({
      serial: index + 1,
      orderId: order.orderNumber || order._id || `ORDER-${index + 1}`,
      invoiceNo: order.invoiceNo || '-',
      customer: order.customerName || 'Guest',
      table: order.tableNumber || '-',
      items: getOrderItems(order.items),
      quantity: getTotalQuantity(order.items),
      subtotal: getAmount(order.subtotal),
      amount: getAmount(order.total),
      utr: order.utr || '-',
      paymentStatus: order.paymentStatus || 'pending',
      status: order.status || 'Unknown',
      date: formatDateTime(order.createdAt),
    }));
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

      doc.setFillColor(22, 91, 60);
      doc.rect(0, 0, pageWidth, 43, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(19);
      doc.text(shop.restaurantName, 14, 15);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);

      doc.text(
        shop.address || 'Address not configured',
        14,
        23
      );

      doc.text(
        `Phone: ${shop.phone || 'Not configured'}`,
        14,
        29
      );

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('SALES & ORDERS REPORT', 14, 38);

      doc.setTextColor(45, 55, 48);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('REPORT SUMMARY', 14, 54);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);

      doc.text(
        `Generated: ${formatDateTime(generatedAt)}`,
        14,
        62
      );

      doc.text(`Total orders: ${orders.length}`, 14, 69);

      doc.text(
        `Paid orders: ${paidOrders.length}`,
        14,
        76
      );

      doc.text(
        `Pending payments: ${pendingPayments}`,
        14,
        83
      );

      doc.text(
        `Confirmed revenue: INR ${totalRevenue.toFixed(2)}`,
        120,
        62
      );

      doc.text(
        `Average paid order: INR ${averageOrder.toFixed(2)}`,
        120,
        69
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
          textColor: [45, 55, 48],
          lineColor: [226, 234, 228],
          lineWidth: 0.2,
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [22, 91, 60],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
        },
        alternateRowStyles: {
          fillColor: [246, 250, 247],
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
        doc.setTextColor(120, 130, 122);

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
    } catch (error) {
      console.error('PDF export failed:', error);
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
        ['RESTAURANT BUSINESS REPORT'],
        [],
        ['Restaurant Details', 'Information'],
        ['Restaurant Name', shop.restaurantName],
        ['Address', shop.address || 'Not configured'],
        ['Phone Number', shop.phone || 'Not configured'],
        ['Report Generated At', formatDateTime(generatedAt)],
        [],
        ['Sales Summary', 'Value'],
        ['Total Orders', orders.length],
        ['Paid Orders', paidOrders.length],
        ['Pending Payments', pendingPayments],
        ['Total Revenue (INR)', totalRevenue],
        ['Average Paid Order (INR)', averageOrder],
        [],
        ['Report Information', 'Details'],
        ['Currency', 'INR'],
        ['Revenue Rule', 'Paid orders excluding cancelled orders'],
        ['Data Source', 'MongoDB - QR Dine backend'],
      ];

      const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);

      summarySheet['!cols'] = [
        { wch: 30 },
        { wch: 42 },
      ];

      summarySheet['!merges'] = [
        {
          s: { r: 0, c: 0 },
          e: { r: 0, c: 1 },
        },
        {
          s: { r: 1, c: 0 },
          e: { r: 1, c: 1 },
        },
      ];

      XLSX.utils.book_append_sheet(
        workbook,
        summarySheet,
        'Summary'
      );

      const orderData = getReportRows().map((row) => ({
        'Sr. No.': row.serial,
        'Order ID': row.orderId,
        'Invoice Number': row.invoiceNo,
        'Customer Name': row.customer,
        'Table Number': row.table,
        'Items': row.items,
        'Total Quantity': row.quantity,
        'Subtotal (INR)': row.subtotal,
        'Total Amount (INR)': row.amount,
        'UTR Number': row.utr,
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

      XLSX.utils.book_append_sheet(
        workbook,
        ordersSheet,
        'Orders'
      );

      workbook.Props = {
        Title: `${shop.restaurantName} Business Report`,
        Subject: 'Restaurant sales and order report',
        Author: shop.restaurantName,
        CreatedDate: generatedAt,
      };

      XLSX.writeFile(
        workbook,
        `${shop.restaurantName.replace(/[^a-z0-9]/gi, '_')}_Report_${getFileDate(generatedAt)}.xlsx`
      );
    } catch (error) {
      console.error('Excel export failed:', error);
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
        [`Revenue (INR): ${totalRevenue.toFixed(2)}`],
        [],
        headings,
        ...rows,
      ]
        .map((row) => row.map(escapeCSV).join(','))
        .join('\n');

      const blob = new Blob(
        ['\uFEFF', csv],
        { type: 'text/csv;charset=utf-8;' }
      );

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');

      anchor.href = url;
      anchor.download = `${shop.restaurantName.replace(/[^a-z0-9]/gi, '_')}_Report_${getFileDate(generatedAt)}.csv`;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('CSV export failed:', error);
      alert('Unable to generate CSV file. Please try again.');
    } finally {
      setExporting('');
    }
  };

  return (
    <div className="page-wrap reports-page">
      <SectionTitle
        title="Reports & exports"
        description="Track restaurant performance and download your business reports."
      />

      {/* RESTAURANT INFORMATION */}

      <section className="report-business-card">
        <div className="report-business-icon">
          <Store size={23} />
        </div>

        <div className="report-business-info">
          <span>RESTAURANT INFORMATION</span>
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
            size={16}
            className={loading ? 'report-spin' : ''}
          />
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </section>

      {/* ERROR */}

      {error && (
        <div className="report-error">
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
          <small>Orders fetched from MongoDB</small>
        </div>

        <div className="report-stat-card">
          <div className="report-stat-top">
            <span>Confirmed revenue</span>
            <div className="report-stat-icon revenue">
              <IndianRupee size={19} />
            </div>
          </div>

          <h2>{formatCurrency(totalRevenue)}</h2>
          <small>{paidOrders.length} paid orders</small>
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
            {pendingPayments} payments awaiting confirmation
          </small>
        </div>
      </div>

      {/* EXPORT SECTION */}

      <section className="report-export-section">
        <div className="report-section-heading">
          <div>
            <span>DOWNLOAD CENTER</span>
            <h3>Export your reports</h3>
            <p>
              Download live restaurant data from your backend.
            </p>
          </div>

          <div className="report-export-count">
            {orders.length} records
          </div>
        </div>

        <div className="report-export-grid">
          {/* PDF */}

          <div className="report-export-card">
            <div className="report-export-card-top">
              <div className="report-file-icon pdf">
                <FileText size={23} />
              </div>

              <span className="report-file-tag">PDF</span>
            </div>

            <h4>PDF Report</h4>

            <p>
              Printable report with restaurant details,
              confirmed revenue, payment information and order records.
            </p>

            <button
              type="button"
              className="report-download-button primary"
              onClick={exportPDF}
              disabled={!!exporting || loading || !!error}
            >
              <Download size={16} />
              {exporting === 'pdf' ? 'Generating...' : 'Download PDF'}
            </button>
          </div>

          {/* EXCEL */}

          <div className="report-export-card">
            <div className="report-export-card-top">
              <div className="report-file-icon excel">
                <FileSpreadsheet size={23} />
              </div>

              <span className="report-file-tag">XLSX</span>
            </div>

            <h4>Excel Workbook</h4>

            <p>
              Summary and detailed order sheets with customer,
              table, items, payment and revenue information.
            </p>

            <button
              type="button"
              className="report-download-button"
              onClick={exportExcel}
              disabled={!!exporting || loading || !!error}
            >
              <Download size={16} />
              {exporting === 'excel' ? 'Generating...' : 'Download Excel'}
            </button>
          </div>

          {/* CSV */}

          <div className="report-export-card">
            <div className="report-export-card-top">
              <div className="report-file-icon csv">
                <FileDown size={23} />
              </div>

              <span className="report-file-tag">CSV</span>
            </div>

            <h4>CSV Data</h4>

            <p>
              Lightweight order data export compatible with
              spreadsheet applications.
            </p>

            <button
              type="button"
              className="report-download-button"
              onClick={exportCSV}
              disabled={!!exporting || loading || !!error}
            >
              <Download size={16} />
              {exporting === 'csv' ? 'Generating...' : 'Download CSV'}
            </button>
          </div>
        </div>
      </section>

      {/* REPORT INFORMATION */}

      <div className="report-information">
        <div className="report-information-icon">
          <CalendarClock size={20} />
        </div>

        <div>
          <b>Report generation timestamp</b>
          <p>
            Every exported file includes restaurant details,
            order information and the local date and time
            at which the report was generated.
          </p>
        </div>
      </div>

      {/* LOADING */}

      {loading && (
        <div className="report-loading">
          <RefreshCw size={16} className="report-spin" />
          Loading orders from database...
        </div>
      )}

      {/* EMPTY STATE */}

      {!loading && !error && orders.length === 0 && (
        <div className="report-loading">
          No orders found in your database yet.
        </div>
      )}
    </div>
  );
}
