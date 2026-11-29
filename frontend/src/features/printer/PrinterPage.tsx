
import { useEffect, useMemo, useState } from 'react';
import {
  Printer,
  Store,
  Phone,
  Settings2,
  Type,
  Barcode,
  Eye,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Receipt,
  MessageSquare,
  Palette,
} from 'lucide-react';
import JsBarcode from 'jsbarcode';

import SectionTitle from '../../components/SectionTitle';
import { api } from '../../services/api';

import './PrinterPage.scss';

type ReceiptWidth = '58mm' | '80mm';
type ReceiptTemplate = 'classic' | 'modern' | 'compact';
type ReceiptFont = 'Arial' | 'Courier New' | 'Verdana' | 'Georgia';
type ReceiptAlignment = 'left' | 'center' | 'right';

interface ReceiptSettings {
  shopName: string;
  address: string;
  pincode: string;
  phone: string;
  width: ReceiptWidth;
  template: ReceiptTemplate;
  fontFamily: ReceiptFont;
  fontSize: number;
  shopNameSize: number;
  alignment: ReceiptAlignment;
  boldShopName: boolean;
  showLogo: boolean;
  showAddress: boolean;
  showPhone: boolean;
  showOrderNumber: boolean;
  showCustomer: boolean;
  showTable: boolean;
  showDate: boolean;
  showItemPrice: boolean;
  showSubtotal: boolean;
  showTotal: boolean;
  showPayment: boolean;
  showBarcode: boolean;
  barcodeLabel: string;
  headerMessage: string;
  thankYouMessage: string;
  footerMessage: string;
}

interface BackendReceiptSettings {
  paperWidth?: ReceiptWidth;
  template?: ReceiptTemplate;
  fontFamily?: ReceiptFont;
  fontSize?: number;
  fontWeight?: string;
  alignment?: ReceiptAlignment;

  showLogo?: boolean;
  showShopName?: boolean;
  showAddress?: boolean;
  showPincode?: boolean;
  showPhone?: boolean;

  showOrderNumber?: boolean;
  showDate?: boolean;
  showTime?: boolean;
  showTable?: boolean;
  showCustomer?: boolean;
  showItems?: boolean;
  showItemPrice?: boolean;
  showQuantity?: boolean;

  showSubtotal?: boolean;
  showDiscount?: boolean;
  showTotal?: boolean;
  showPaymentMethod?: boolean;
  showPaymentStatus?: boolean;
  showUPI?: boolean;

  showBarcode?: boolean;
  barcodeType?: string;
  barcodeValue?: string;

  thankYouMessage?: string;
  footerText?: string;
  customHeader?: string;
  customFooter?: string;

  compactMode?: boolean;
  boldShopName?: boolean;
  boldTotal?: boolean;
  dashedDivider?: boolean;
}

interface SettingsResponse {
  success: boolean;
  settings: {
    restaurantName?: string;
    address?: string;
    pincode?: string;
    phone?: string;
    upiId?: string;
    receiptSettings?: BackendReceiptSettings;
  };
}

const defaultSettings: ReceiptSettings = {
  shopName: 'QR Dine Restaurant',
  address: '',
  pincode: '',
  phone: '',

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
  showOrderNumber: true,
  showCustomer: true,
  showTable: true,
  showDate: true,
  showItemPrice: true,
  showSubtotal: true,
  showTotal: true,
  showPayment: true,
  showBarcode: true,

  barcodeLabel: 'Scan / Reference',
  headerMessage: 'Welcome! Thank you for dining with us.',
  thankYouMessage: 'Thank you for visiting!',
  footerMessage: 'Please visit again.',
};

const fromBackendReceipt = (
  saved: BackendReceiptSettings | undefined,
  restaurant: SettingsResponse['settings']
): ReceiptSettings => {
  if (!saved) {
    return {
      ...defaultSettings,
      shopName: restaurant.restaurantName || defaultSettings.shopName,
      address: restaurant.address || '',
      pincode: restaurant.pincode || '',
      phone: restaurant.phone || '',
    };
  }

  return {
    ...defaultSettings,

    shopName: restaurant.restaurantName || defaultSettings.shopName,
    address: restaurant.address || '',
    pincode: restaurant.pincode || '',
    phone: restaurant.phone || '',

    width: saved.paperWidth || defaultSettings.width,

    template:
      saved.template ||
      (saved.compactMode ? 'compact' : defaultSettings.template),

    fontFamily: saved.fontFamily || defaultSettings.fontFamily,
    fontSize: saved.fontSize ?? defaultSettings.fontSize,

    shopNameSize: Math.max(
      14,
      Math.min(28, (saved.fontSize ?? 12) + 8)
    ),

    alignment: saved.alignment || defaultSettings.alignment,

    boldShopName:
      saved.boldShopName ??
      (saved.fontWeight === 'bold' || defaultSettings.boldShopName),

    showLogo: saved.showLogo ?? defaultSettings.showLogo,
    showAddress: saved.showAddress ?? defaultSettings.showAddress,
    showPhone: saved.showPhone ?? defaultSettings.showPhone,

    showOrderNumber:
      saved.showOrderNumber ?? defaultSettings.showOrderNumber,

    showCustomer: saved.showCustomer ?? defaultSettings.showCustomer,
    showTable: saved.showTable ?? defaultSettings.showTable,
    showDate: saved.showDate ?? defaultSettings.showDate,

    showItemPrice:
      saved.showItemPrice ?? defaultSettings.showItemPrice,

    showSubtotal: saved.showSubtotal ?? defaultSettings.showSubtotal,
    showTotal: saved.showTotal ?? defaultSettings.showTotal,

    showPayment:
      saved.showPaymentMethod ??
      saved.showPaymentStatus ??
      defaultSettings.showPayment,

    showBarcode: saved.showBarcode ?? defaultSettings.showBarcode,

    barcodeLabel: saved.barcodeValue || defaultSettings.barcodeLabel,

    headerMessage: saved.customHeader || '',

    thankYouMessage:
      saved.thankYouMessage || defaultSettings.thankYouMessage,

    footerMessage:
      saved.footerText ||
      saved.customFooter ||
      defaultSettings.footerMessage,
  };
};

const toBackendReceipt = (
  ui: ReceiptSettings
): BackendReceiptSettings => ({
  paperWidth: ui.width,
  template: ui.template,
  fontFamily: ui.fontFamily,
  fontSize: ui.fontSize,
  fontWeight: ui.boldShopName ? 'bold' : 'normal',
  alignment: ui.alignment,

  showLogo: ui.showLogo,
  showShopName: true,
  showAddress: ui.showAddress,
  showPincode: ui.showAddress,
  showPhone: ui.showPhone,

  showOrderNumber: ui.showOrderNumber,
  showDate: ui.showDate,
  showTime: ui.showDate,
  showTable: ui.showTable,
  showCustomer: ui.showCustomer,
  showItems: true,
  showItemPrice: ui.showItemPrice,
  showQuantity: true,

  showSubtotal: ui.showSubtotal,
  showDiscount: false,
  showTotal: ui.showTotal,
  showPaymentMethod: ui.showPayment,
  showPaymentStatus: ui.showPayment,
  showUPI: false,

  showBarcode: ui.showBarcode,
  barcodeType: 'CODE128',
  barcodeValue: ui.barcodeLabel,

  thankYouMessage: ui.thankYouMessage,
  footerText: ui.footerMessage,
  customHeader: ui.headerMessage,
  customFooter: ui.footerMessage,

  compactMode: ui.template === 'compact',
  boldShopName: ui.boldShopName,
  boldTotal: true,
  dashedDivider: true,
});

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };

    return entities[char];
  });

export default function PrinterPage() {
  const [settings, setSettings] =
    useState<ReceiptSettings>(defaultSettings);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const response = await api<SettingsResponse>('/settings');

        if (!active) return;

        setSettings(
          fromBackendReceipt(
            response.settings?.receiptSettings,
            response.settings || {}
          )
        );
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load receipt settings.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  const update = <K extends keyof ReceiptSettings>(
    key: K,
    value: ReceiptSettings[K]
  ) => {
    setSettings((previous) => ({
      ...previous,
      [key]: value,
    }));

    setMessage('');
    setError('');
  };

  const saveSettings = async () => {
    if (!settings.shopName.trim()) {
      setError('Please enter your restaurant name.');
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    try {
      await api('/settings', {
        method: 'PUT',
        body: JSON.stringify({
          restaurantName: settings.shopName,
          address: settings.address,
          pincode: settings.pincode,
          phone: settings.phone,
          receiptSettings: toBackendReceipt(settings),
        }),
      });

      setMessage('Receipt settings saved successfully.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save receipt settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  const resetSettings = () => {
    if (
      !window.confirm(
        'Reset all receipt settings to their default values?'
      )
    ) {
      return;
    }

    setSettings({ ...defaultSettings });
    setMessage('');
    setError('');
  };

  const generatedDate = useMemo(
    () =>
      new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    []
  );

  const generateBarcode = () => {
    const canvas = document.createElement('canvas');

    JsBarcode(canvas, 'QRDINE-TEST-0001', {
      format: 'CODE128',
      width: 1.5,
      height: 42,
      displayValue: true,
      fontSize: 11,
      margin: 2,
      background: '#ffffff',
      lineColor: '#111111',
    });

    return canvas.toDataURL('image/png');
  };

  const printTestReceipt = () => {
    if (!settings.shopName.trim()) {
      setError('Please enter your restaurant name before printing.');
      return;
    }

    const popup = window.open(
      '',
      '_blank',
      'width=500,height=750'
    );

    if (!popup) {
      setError(
        'Print window was blocked. Please allow pop-ups for this site.'
      );
      return;
    }

    const s = settings;
    const barcode = s.showBarcode ? generateBarcode() : '';

    const font = escapeHtml(s.fontFamily);
    const shopName = escapeHtml(s.shopName);
    const address = escapeHtml(s.address);
    const pincode = escapeHtml(s.pincode);
    const phone = escapeHtml(s.phone);
    const header = escapeHtml(s.headerMessage);
    const thanks = escapeHtml(s.thankYouMessage);
    const footer = escapeHtml(s.footerMessage);
    const barcodeLabel = escapeHtml(s.barcodeLabel);

    const row = (label: string, value: string) =>
      `<div class="line"><span>${label}</span><span>${value}</span></div>`;

    const itemRows = [
      row('Masala Dosa x 2', '₹160.00'),
      row('Tea x 2', '₹40.00'),
      row('Water Bottle x 1', '₹20.00'),
    ].join('');

    const subtotalRow = s.showSubtotal
      ? row('Subtotal', '₹220.00')
      : '';

    const totalRow = s.showTotal
      ? `<div class="total"><span>TOTAL</span><strong>₹231.00</strong></div>`
      : '';

    const customerRows = [
      s.showOrderNumber
        ? row('Order No.', 'TEST-0001')
        : '',
      s.showCustomer
        ? row('Customer', 'Test Customer')
        : '',
      s.showTable
        ? row('Table', 'T01')
        : '',
      s.showDate
        ? row('Date', generatedDate)
        : '',
    ].join('');

    const shopDetails = [
      s.showAddress && address
        ? `<div>${address}${s.showAddress && pincode ? ` - ${pincode}` : ''}</div>`
        : '',
      s.showPhone && phone
        ? `<div>Phone: ${phone}</div>`
        : '',
    ].join('');

    popup.document.open();

    popup.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8" />
          <title>Test Receipt - ${shopName}</title>

          <style>
            @page {
              size: ${s.width} auto;
              margin: 2mm;
            }

            * {
              box-sizing: border-box;
            }

            body {
              width: 100%;
              max-width: ${s.width === '58mm' ? '54mm' : '76mm'};
              margin: 0 auto;
              padding: 2mm;
              color: #111;
              background: #fff;
              font-family: "${font}", sans-serif;
              font-size: ${s.fontSize}px;
              text-align: ${s.alignment};
              line-height: 1.45;
            }

            .shop-name {
              margin: 0 0 5px;
              font-size: ${s.shopNameSize}px;
              font-weight: ${s.boldShopName ? '800' : '400'};
              line-height: 1.2;
              overflow-wrap: anywhere;
            }

            .shop-details {
              font-size: ${Math.max(9, s.fontSize - 1)}px;
            }

            .message {
              margin: 8px 0;
              font-size: ${s.fontSize}px;
              white-space: pre-wrap;
              overflow-wrap: anywhere;
            }

            .divider {
              margin: 8px 0;
              border-top: 1px dashed #333;
            }

            .section-title {
              margin: 6px 0;
              font-weight: 800;
            }

            .line {
              display: flex;
              justify-content: space-between;
              gap: 8px;
              margin: 4px 0;
              text-align: left;
            }

            .line span:last-child {
              flex-shrink: 0;
              text-align: right;
            }

            .total {
              display: flex;
              justify-content: space-between;
              gap: 8px;
              margin-top: 8px;
              padding: 8px 0;
              border-top: 1px dashed #333;
              border-bottom: 1px dashed #333;
              font-size: ${s.fontSize + 2}px;
              text-align: left;
            }

            .barcode {
              display: block;
              width: 90%;
              max-height: 65px;
              margin: 9px auto 3px;
              object-fit: contain;
            }

            .barcode-label {
              font-size: 9px;
            }

            .footer {
              margin-top: 9px;
              font-size: ${Math.max(9, s.fontSize - 1)}px;
              white-space: pre-wrap;
              overflow-wrap: anywhere;
            }

            @media screen {
              body {
                margin: 20px auto;
              }
            }
          </style>
        </head>

        <body>
          <header>
            ${s.showLogo ? '<div style="font-size:28px;margin-bottom:5px;">✦</div>' : ''}
            <h1 class="shop-name">${shopName}</h1>
            <div class="shop-details">${shopDetails}</div>
            ${header ? `<div class="message">${header}</div>` : ''}
          </header>

          <div class="divider"></div>

          <div class="section-title">ORDER DETAILS</div>
          ${customerRows}

          <div class="divider"></div>

          <div class="section-title">ITEMS</div>
          ${itemRows}

          <div class="divider"></div>

          ${subtotalRow}
          ${totalRow}

          ${s.showPayment ? row('Payment', 'Paid') : ''}

          ${barcode ? `
            <div class="divider"></div>
            <img class="barcode" src="${barcode}" />
            <div class="barcode-label">${barcodeLabel}</div>
          ` : ''}

          <div class="footer">
            ${thanks ? `<strong>${thanks}</strong>` : ''}
            ${footer ? `<div>${footer}</div>` : ''}
          </div>

          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 400);
            };
          </script>
        </body>
      </html>
    `);

    popup.document.close();
    setError('');
  };

  const Toggle = ({
    label,
    checked,
    onChange,
  }: {
    label: string;
    checked: boolean;
    onChange: (value: boolean) => void;
  }) => (
    <label className="printer-toggle">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="printer-switch" />
    </label>
  );

  return (
    <div className="page-wrap printer-page">
      <SectionTitle
        title="Receipt & printer"
        description="Design, customize and control every detail of your restaurant receipts."
      />

      <div className="printer-page-grid">
        <div className="printer-editor">

          {/* SHOP INFORMATION */}

          <section className="printer-card">
            <div className="printer-card-heading">
              <div className="printer-card-icon">
                <Store size={20} />
              </div>
              <div>
                <h3>Shop information</h3>
                <p>Business details displayed on your receipts.</p>
              </div>
            </div>

            <div className="printer-form-grid">
              <label className="printer-field full">
                Shop name
                <input
                  value={settings.shopName}
                  onChange={(e) => update('shopName', e.target.value)}
                  placeholder="Your restaurant name"
                  maxLength={100}
                />
              </label>

              <label className="printer-field full">
                Address
                <input
                  value={settings.address}
                  onChange={(e) => update('address', e.target.value)}
                  placeholder="Restaurant address"
                  maxLength={200}
                />
              </label>

              <label className="printer-field">
                Pincode
                <input
                  value={settings.pincode}
                  onChange={(e) => update('pincode', e.target.value)}
                  placeholder="Pincode"
                  maxLength={10}
                />
              </label>

              <label className="printer-field">
                <span><Phone size={13} /> Phone number</span>
                <input
                  value={settings.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  placeholder="Restaurant phone"
                  maxLength={20}
                />
              </label>
            </div>
          </section>

          {/* RECEIPT LAYOUT */}

          <section className="printer-card">
            <div className="printer-card-heading">
              <div className="printer-card-icon">
                <Settings2 size={20} />
              </div>
              <div>
                <h3>Receipt layout</h3>
                <p>Choose the paper size and receipt design.</p>
              </div>
            </div>

            <div className="printer-form-grid">
              <label className="printer-field">
                Receipt width
                <select
                  value={settings.width}
                  onChange={(e) =>
                    update('width', e.target.value as ReceiptWidth)
                  }
                >
                  <option value="58mm">58mm thermal</option>
                  <option value="80mm">80mm thermal</option>
                </select>
              </label>

              <label className="printer-field">
                Template
                <select
                  value={settings.template}
                  onChange={(e) =>
                    update('template', e.target.value as ReceiptTemplate)
                  }
                >
                  <option value="classic">Classic</option>
                  <option value="modern">Modern</option>
                  <option value="compact">Compact</option>
                </select>
              </label>

              <label className="printer-field">
                Font family
                <select
                  value={settings.fontFamily}
                  onChange={(e) =>
                    update('fontFamily', e.target.value as ReceiptFont)
                  }
                >
                  <option value="Arial">Arial</option>
                  <option value="Courier New">Courier New</option>
                  <option value="Verdana">Verdana</option>
                  <option value="Georgia">Georgia</option>
                </select>
              </label>

              <label className="printer-field">
                Text alignment
                <select
                  value={settings.alignment}
                  onChange={(e) =>
                    update('alignment', e.target.value as ReceiptAlignment)
                  }
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </label>

              <label className="printer-field">
                Body font size ({settings.fontSize}px)
                <input
                  type="range"
                  min="9"
                  max="16"
                  value={settings.fontSize}
                  onChange={(e) => update('fontSize', Number(e.target.value))}
                />
              </label>

              <label className="printer-field">
                Shop name size ({settings.shopNameSize}px)
                <input
                  type="range"
                  min="14"
                  max="28"
                  value={settings.shopNameSize}
                  onChange={(e) =>
                    update('shopNameSize', Number(e.target.value))
                  }
                />
              </label>
            </div>

            <div className="printer-toggle-list">
              <Toggle
                label="Bold shop name"
                checked={settings.boldShopName}
                onChange={(v) => update('boldShopName', v)}
              />

              <Toggle
                label="Show logo placeholder"
                checked={settings.showLogo}
                onChange={(v) => update('showLogo', v)}
              />
            </div>
          </section>

          {/* RECEIPT CONTENT */}

          <section className="printer-card">
            <div className="printer-card-heading">
              <div className="printer-card-icon">
                <Eye size={20} />
              </div>
              <div>
                <h3>Receipt content</h3>
                <p>Choose exactly what appears on the printed receipt.</p>
              </div>
            </div>

            <div className="printer-toggle-grid">
              <Toggle
                label="Shop address"
                checked={settings.showAddress}
                onChange={(v) => update('showAddress', v)}
              />

              <Toggle
                label="Phone number"
                checked={settings.showPhone}
                onChange={(v) => update('showPhone', v)}
              />

              <Toggle
                label="Order number"
                checked={settings.showOrderNumber}
                onChange={(v) => update('showOrderNumber', v)}
              />

              <Toggle
                label="Customer name"
                checked={settings.showCustomer}
                onChange={(v) => update('showCustomer', v)}
              />

              <Toggle
                label="Table number"
                checked={settings.showTable}
                onChange={(v) => update('showTable', v)}
              />

              <Toggle
                label="Date and time"
                checked={settings.showDate}
                onChange={(v) => update('showDate', v)}
              />

              <Toggle
                label="Item prices"
                checked={settings.showItemPrice}
                onChange={(v) => update('showItemPrice', v)}
              />

              <Toggle
                label="Subtotal"
                checked={settings.showSubtotal}
                onChange={(v) => update('showSubtotal', v)}
              />

              <Toggle
                label="Total amount"
                checked={settings.showTotal}
                onChange={(v) => update('showTotal', v)}
              />

              <Toggle
                label="Payment method"
                checked={settings.showPayment}
                onChange={(v) => update('showPayment', v)}
              />

              <Toggle
                label="Barcode"
                checked={settings.showBarcode}
                onChange={(v) => update('showBarcode', v)}
              />
            </div>
          </section>

          {/* MESSAGES AND BARCODE */}

          <section className="printer-card">
            <div className="printer-card-heading">
              <div className="printer-card-icon">
                <MessageSquare size={20} />
              </div>
              <div>
                <h3>Messages & barcode</h3>
                <p>Personalize your receipt with your own messages.</p>
              </div>
            </div>

            <div className="printer-form-grid">
              <label className="printer-field full">
                Header message
                <textarea
                  rows={2}
                  value={settings.headerMessage}
                  onChange={(e) => update('headerMessage', e.target.value)}
                  placeholder="Welcome message"
                  maxLength={250}
                />
              </label>

              <label className="printer-field full">
                Thank-you message
                <textarea
                  rows={2}
                  value={settings.thankYouMessage}
                  onChange={(e) =>
                    update('thankYouMessage', e.target.value)
                  }
                  placeholder="Thank you for visiting!"
                  maxLength={250}
                />
              </label>

              <label className="printer-field full">
                Footer message
                <textarea
                  rows={2}
                  value={settings.footerMessage}
                  onChange={(e) => update('footerMessage', e.target.value)}
                  placeholder="Please visit again."
                  maxLength={250}
                />
              </label>

              <label className="printer-field full">
                Barcode caption
                <input
                  value={settings.barcodeLabel}
                  onChange={(e) => update('barcodeLabel', e.target.value)}
                  placeholder="Scan / Reference"
                  maxLength={80}
                />
              </label>
            </div>

            <div className="printer-barcode-note">
              <Barcode size={19} />
              <span>
                Code 128 barcode is used for the sample receipt.
                The test barcode is not a payment QR code.
              </span>
            </div>
          </section>

          {/* ACTIONS */}

          <div className="printer-actions">
            <button
              type="button"
              className="printer-reset-button"
              onClick={resetSettings}
              disabled={saving}
            >
              <RotateCcw size={16} />
              Reset
            </button>

            <button
              type="button"
              className="printer-save-button"
              onClick={saveSettings}
              disabled={saving || loading}
            >
              <Save size={17} />
              {saving ? 'Saving...' : 'Save receipt settings'}
            </button>
          </div>

          {message && (
            <div className="printer-feedback success">
              <CheckCircle2 size={17} />
              {message}
            </div>
          )}

          {error && (
            <div className="printer-feedback error">
              <AlertCircle size={17} />
              {error}
            </div>
          )}
        </div>

        {/* LIVE PREVIEW */}

        <aside className="printer-preview-column">
          <div className="printer-preview-card">
            <div className="printer-preview-heading">
              <div>
                <span>LIVE DESIGN</span>
                <h3>Receipt preview</h3>
              </div>

              <div className="printer-preview-status">
                <span />
                Preview
              </div>
            </div>

            <div className="printer-paper-wrap">
              <div
                className={`printer-paper ${settings.template}`}
                style={{
                  maxWidth: settings.width === '58mm' ? '220px' : '290px',
                  fontFamily: settings.fontFamily,
                  fontSize: `${settings.fontSize}px`,
                  textAlign: settings.alignment,
                }}
              >
                <div
                  className="preview-shop-name"
                  style={{
                    fontSize: `${settings.shopNameSize}px`,
                    fontWeight: settings.boldShopName ? 800 : 400,
                  }}
                >
                  {settings.showLogo && (
                    <span className="preview-logo">✦</span>
                  )}
                  {settings.shopName || 'Your Shop Name'}
                </div>

                {settings.showAddress && settings.address && (
                  <div>{settings.address}</div>
                )}

                {settings.showAddress && settings.pincode && (
                  <div>{settings.pincode}</div>
                )}

                {settings.showPhone && settings.phone && (
                  <div>Phone: {settings.phone}</div>
                )}

                {settings.headerMessage && (
                  <p>{settings.headerMessage}</p>
                )}

                <div className="preview-divider" />

                <strong>ORDER DETAILS</strong>

                {settings.showOrderNumber && (
                  <div className="preview-row">
                    <span>Order No.</span>
                    <span>TEST-0001</span>
                  </div>
                )}

                {settings.showCustomer && (
                  <div className="preview-row">
                    <span>Customer</span>
                    <span>Test Customer</span>
                  </div>
                )}

                {settings.showTable && (
                  <div className="preview-row">
                    <span>Table</span>
                    <span>T01</span>
                  </div>
                )}

                {settings.showDate && (
                  <div className="preview-row">
                    <span>Date</span>
                    <span>Today</span>
                  </div>
                )}

                <div className="preview-divider" />

                <strong>ITEMS</strong>

                <div className="preview-row">
                  <span>Masala Dosa x 2</span>
                  {settings.showItemPrice && <span>₹160</span>}
                </div>

                <div className="preview-row">
                  <span>Tea x 2</span>
                  {settings.showItemPrice && <span>₹40</span>}
                </div>

                <div className="preview-row">
                  <span>Water Bottle x 1</span>
                  {settings.showItemPrice && <span>₹20</span>}
                </div>

                <div className="preview-divider" />

                {settings.showSubtotal && (
                  <div className="preview-row">
                    <span>Subtotal</span>
                    <span>₹220</span>
                  </div>
                )}

                {settings.showTotal && (
                  <div className="preview-total">
                    <span>TOTAL</span>
                    <b>₹231</b>
                  </div>
                )}

                {settings.showPayment && (
                  <div className="preview-row">
                    <span>Payment</span>
                    <span>Paid</span>
                  </div>
                )}

                {settings.showBarcode && (
                  <div className="preview-barcode">
                    <Barcode size={48} />
                    <small>{settings.barcodeLabel}</small>
                    <small>QRDINE-TEST-0001</small>
                  </div>
                )}

                <div className="preview-thanks">
                  <b>{settings.thankYouMessage}</b>
                  <p>{settings.footerMessage}</p>
                </div>
              </div>
            </div>

            <div className="printer-preview-meta">
              <span>
                <Receipt size={14} /> {settings.width} paper
              </span>
              <span>
                <Type size={14} /> {settings.fontFamily}
              </span>
              <span>
                <Palette size={14} /> {settings.template}
              </span>
            </div>

            <button
              type="button"
              className="printer-test-button"
              onClick={printTestReceipt}
              disabled={loading}
            >
              <Printer size={18} />
              Print test receipt
            </button>
          </div>

          <div className="printer-hardware-note">
            <Printer size={19} />
            <div>
              <b>Thermal printer compatibility</b>
              <p>
                This page uses your browser's print dialog. Select
                your installed 58mm or 80mm thermal printer and
                configure paper settings in its driver.
              </p>
            </div>
          </div>
        </aside>
      </div>

      {loading && (
        <div className="printer-loading">
          Loading receipt configuration...
        </div>
      )}
    </div>
  );
}
