
import { useCallback, useEffect, useState } from 'react';
import SectionTitle from '../../components/SectionTitle';
import { api } from '../../services/api';

import {
  Plus,
  Pencil,
  X,
  Check,
  QrCode,
  ExternalLink,
  RefreshCw,
  Store,
  CheckCircle2,
  AlertCircle,
  Power,
  Copy,
} from 'lucide-react';

import './TablesPage.scss';

// ===================================================
// CUSTOMER FRONTEND URL
// ===================================================

const CUSTOMER_URL = (
  import.meta.env.VITE_CUSTOMER_URL ||
  window.location.origin
).replace(/\/+$/, '');

// ===================================================
// TYPES
// ===================================================

interface RestaurantTable {
  _id: string;
  tableNumber: string;
  active: boolean;
  qrUrl: string;
  createdAt?: string;
}

interface TablesResponse {
  success: boolean;
  tables: RestaurantTable[];
}

interface TableResponse {
  success: boolean;
  message: string;
  table: RestaurantTable;
}

interface QRResponse {
  success: boolean;
  qrData: string;
  qrUrl: string;
}

// ===================================================
// HELPERS
// ===================================================

function getCustomerUrl(tableNumber: string): string {
  return `${CUSTOMER_URL}/login?table=${encodeURIComponent(
    tableNumber
  )}`;
}

function sortTables(items: RestaurantTable[]): RestaurantTable[] {
  return [...items].sort((a, b) =>
    a.tableNumber.localeCompare(
      b.tableNumber,
      undefined,
      { numeric: true }
    )
  );
}

// ===================================================
// COMPONENT
// ===================================================

export default function TablesPage() {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [newTableNumber, setNewTableNumber] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNumber, setEditingNumber] = useState('');

  const [qrTable, setQrTable] = useState<RestaurantTable | null>(null);
  const [qrData, setQrData] = useState('');
  const [qrLoading, setQrLoading] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // ===================================================
  // LOAD TABLES
  // ===================================================

  const loadTables = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api<TablesResponse>('/tables');

      setTables(
        Array.isArray(response.tables)
          ? sortTables(response.tables)
          : []
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load tables'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTables();
  }, [loadTables]);

  // ===================================================
  // CREATE TABLE
  // ===================================================

  const createTable = async () => {
    const tableNumber = newTableNumber.trim();

    if (!tableNumber) {
      setError('Please enter a table number.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await api<TableResponse>('/tables', {
        method: 'POST',
        body: JSON.stringify({ tableNumber }),
      });

      if (!response.table) {
        throw new Error('Table was not returned by the server.');
      }

      setTables((previous) =>
        sortTables([...previous, response.table])
      );

      setNewTableNumber('');
      setSuccess('New table created successfully.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to create table'
      );
    } finally {
      setSaving(false);
    }
  };

  // ===================================================
  // EDIT TABLE
  // ===================================================

  const startEditing = (table: RestaurantTable) => {
    setEditingId(table._id);
    setEditingNumber(table.tableNumber);
    setError('');
    setSuccess('');
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingNumber('');
  };

  // ===================================================
  // UPDATE TABLE NUMBER
  // ===================================================

  const updateTable = async (table: RestaurantTable) => {
    const tableNumber = editingNumber.trim();

    if (!tableNumber) {
      setError('Table number cannot be empty.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await api<TableResponse>(
        `/tables/${table._id}`,
        {
          method: 'PUT',
          body: JSON.stringify({ tableNumber }),
        }
      );

      if (!response.table) {
        throw new Error('Updated table was not returned by the server.');
      }

      setTables((previous) =>
        sortTables(
          previous.map((item) =>
            item._id === table._id ? response.table : item
          )
        )
      );

      setEditingId(null);
      setEditingNumber('');
      setSuccess('Table number updated successfully.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to update table'
      );
    } finally {
      setSaving(false);
    }
  };

  // ===================================================
  // TOGGLE TABLE STATUS
  // ===================================================

  const toggleTableStatus = async (table: RestaurantTable) => {
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await api<TableResponse>(
        `/tables/${table._id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            active: !table.active,
          }),
        }
      );

      if (!response.table) {
        throw new Error('Updated table was not returned by the server.');
      }

      setTables((previous) =>
        previous.map((item) =>
          item._id === table._id ? response.table : item
        )
      );

      setSuccess(
        response.table.active
          ? 'Table activated successfully.'
          : 'Table deactivated successfully.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to update table status'
      );
    } finally {
      setSaving(false);
    }
  };

  // ===================================================
  // SHOW QR CODE
  // ===================================================

  const showQR = async (table: RestaurantTable) => {
    setQrTable(table);
    setQrData('');
    setQrLoading(true);
    setError('');

    try {
      const response = await api<QRResponse>(
        `/tables/${table._id}/qr`
      );

      if (!response.qrData) {
        throw new Error('QR image was not returned by the server.');
      }

      setQrData(response.qrData);

      if (response.qrUrl) {
        setQrTable((previous) =>
          previous
            ? { ...previous, qrUrl: response.qrUrl }
            : previous
        );

        setTables((previous) =>
          previous.map((item) =>
            item._id === table._id
              ? { ...item, qrUrl: response.qrUrl }
              : item
          )
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to generate QR code'
      );

      setQrTable(null);
    } finally {
      setQrLoading(false);
    }
  };

  const closeQR = () => {
    setQrTable(null);
    setQrData('');
    setQrLoading(false);
  };

  // ===================================================
  // COPY QR LINK
  // ===================================================

  const copyQRLink = async (url: string) => {
    if (!url) {
      setError('QR link is unavailable.');
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setError('');
      setSuccess('QR menu link copied successfully.');
    } catch {
      setError('Unable to copy link. Please copy it manually.');
    }
  };

  // ===================================================
  // OPEN CUSTOMER MENU
  // ===================================================

  const previewTable = (table: RestaurantTable) => {
    if (!table.active) {
      setError('This table is inactive.');
      return;
    }

    window.open(
      getCustomerUrl(table.tableNumber),
      '_blank',
      'noopener,noreferrer'
    );
  };

  // ===================================================
  // STATISTICS
  // ===================================================

  const activeCount = tables.filter(
    (table) => table.active
  ).length;

  const inactiveCount = tables.length - activeCount;

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="tables-page">

      <SectionTitle
        title="Tables & QR codes"
        description="Create, edit and manage your restaurant table QR codes."
      />

      {/* STATISTICS */}

      <div className="tables-stats">

        <div className="tables-stat-card">
          <div className="tables-stat-icon total">
            <Store size={20} />
          </div>
          <div>
            <span>Total tables</span>
            <strong>{tables.length}</strong>
          </div>
        </div>

        <div className="tables-stat-card">
          <div className="tables-stat-icon active">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <span>Active tables</span>
            <strong>{activeCount}</strong>
          </div>
        </div>

        <div className="tables-stat-card">
          <div className="tables-stat-icon inactive">
            <Power size={20} />
          </div>
          <div>
            <span>Inactive tables</span>
            <strong>{inactiveCount}</strong>
          </div>
        </div>

      </div>

      {/* ALERTS */}

      {error && (
        <div className="tables-alert error">
          <AlertCircle size={17} />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Close error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="tables-alert success">
          <CheckCircle2 size={17} />
          <span>{success}</span>
          <button
            type="button"
            onClick={() => setSuccess('')}
            aria-label="Close success"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* CREATE TABLE */}

      <section className="tables-create-panel">

        <div className="tables-create-heading">
          <div className="tables-create-icon">
            <Plus size={21} />
          </div>
          <div>
            <h3>Add a new table</h3>
            <p>
              Create a unique table number and generate its QR link.
            </p>
          </div>
        </div>

        <div className="tables-create-form">

          <div className="tables-input-group">
            <label htmlFor="new-table-number">
              Table number
            </label>
            <input
              id="new-table-number"
              type="text"
              placeholder="Example: T01 or Table 01"
              value={newTableNumber}
              onChange={(event) =>
                setNewTableNumber(event.target.value)
              }
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  void createTable();
                }
              }}
              maxLength={30}
            />
          </div>

          <button
            type="button"
            className="tables-primary-btn"
            onClick={() => void createTable()}
            disabled={saving || !newTableNumber.trim()}
          >
            {saving ? (
              <RefreshCw size={17} className="tables-spin" />
            ) : (
              <Plus size={18} />
            )}
            Add table
          </button>

        </div>
      </section>

      {/* TABLE LIST */}

      <section className="tables-list-section">

        <div className="tables-list-heading">
          <div>
            <h3>Your restaurant tables</h3>
            <p>
              Manage table numbers, QR codes and availability.
            </p>
          </div>

          <button
            type="button"
            className="tables-refresh-btn"
            onClick={() => void loadTables()}
            disabled={loading}
            aria-label="Refresh tables"
          >
            <RefreshCw
              size={17}
              className={loading ? 'tables-spin' : ''}
            />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="tables-loading">
            <RefreshCw size={24} className="tables-spin" />
            <span>Loading restaurant tables...</span>
          </div>
        ) : tables.length === 0 ? (
          <div className="tables-empty">
            <div>
              <QrCode size={31} />
            </div>
            <h3>No tables created yet</h3>
            <p>
              Add your first table above to generate its customer QR menu.
            </p>
          </div>
        ) : (
          <div className="tables-grid">

            {tables.map((table) => {
              const isEditing = editingId === table._id;
              const customerUrl = getCustomerUrl(table.tableNumber);

              return (
                <article
                  className={`table-management-card ${
                    !table.active ? 'table-disabled' : ''
                  }`}
                  key={table._id}
                >

                  <div className="table-card-top">
                    <div className="table-card-symbol">
                      <QrCode size={20} />
                    </div>

                    <span
                      className={`table-status ${
                        table.active ? 'is-active' : 'is-inactive'
                      }`}
                    >
                      <span />
                      {table.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="table-edit-area">

                      <label htmlFor={`edit-${table._id}`}>
                        Edit table number
                      </label>

                      <input
                        id={`edit-${table._id}`}
                        type="text"
                        value={editingNumber}
                        onChange={(event) =>
                          setEditingNumber(event.target.value)
                        }
                        maxLength={30}
                        autoFocus
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            void updateTable(table);
                          }
                          if (event.key === 'Escape') {
                            cancelEditing();
                          }
                        }}
                      />

                      <div className="table-edit-actions">
                        <button
                          type="button"
                          onClick={cancelEditing}
                          disabled={saving}
                        >
                          <X size={15} />
                          Cancel
                        </button>

                        <button
                          type="button"
                          onClick={() => void updateTable(table)}
                          disabled={saving || !editingNumber.trim()}
                        >
                          <Check size={15} />
                          Save
                        </button>
                      </div>

                    </div>
                  ) : (
                    <>
                      <div className="table-card-number">
                        <span>TABLE</span>
                        <h3>{table.tableNumber}</h3>
                      </div>

                      <div className="table-card-link">
                        <span>Customer QR link</span>
                        <p title={customerUrl}>
                          {customerUrl}
                        </p>
                      </div>

                      <div className="table-card-actions">
                        <button
                          type="button"
                          className="table-action-edit"
                          onClick={() => startEditing(table)}
                          disabled={saving}
                        >
                          <Pencil size={15} />
                          Edit
                        </button>

                        <button
                          type="button"
                          className="table-action-qr"
                          onClick={() => void showQR(table)}
                          disabled={qrLoading}
                        >
                          <QrCode size={15} />
                          View QR
                        </button>
                      </div>

                      <div className="table-card-bottom">
                        <button
                          type="button"
                          onClick={() => void toggleTableStatus(table)}
                          disabled={saving}
                        >
                          <Power size={14} />
                          {table.active ? 'Deactivate' : 'Activate'}
                        </button>

                        <button
                          type="button"
                          onClick={() => previewTable(table)}
                          disabled={!table.active}
                        >
                          Preview
                          <ExternalLink size={13} />
                        </button>
                      </div>
                    </>
                  )}

                </article>
              );
            })}

          </div>
        )}
      </section>

      {/* QR MODAL */}

      {qrTable && (
        <div
          className="table-qr-overlay"
          onClick={closeQR}
        >
          <section
            className="table-qr-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Table QR code"
            onClick={(event) => event.stopPropagation()}
          >

            <button
              type="button"
              className="table-qr-close"
              onClick={closeQR}
              aria-label="Close QR code"
            >
              <X size={20} />
            </button>

            <div className="table-qr-heading">
              <div>
                <QrCode size={22} />
              </div>
              <span>TABLE QR CODE</span>
            </div>

            <h3>{qrTable.tableNumber}</h3>

            <p>
              Scan this QR code to open the customer ordering page.
            </p>

            <div className="table-qr-image">
              {qrLoading ? (
                <RefreshCw size={27} className="tables-spin" />
              ) : qrData ? (
                <img
                  src={qrData}
                  alt={`QR code for ${qrTable.tableNumber}`}
                />
              ) : (
                <span>QR code unavailable</span>
              )}
            </div>

            <div className="table-qr-url">
              {qrTable.qrUrl || getCustomerUrl(qrTable.tableNumber)}
            </div>

            <div className="table-qr-actions">

              <button
                type="button"
                className="table-qr-copy"
                onClick={() =>
                  void copyQRLink(
                    qrTable.qrUrl || getCustomerUrl(qrTable.tableNumber)
                  )
                }
              >
                <Copy size={16} />
                Copy link
              </button>

              <button
                type="button"
                className="table-qr-download"
                disabled={!qrData || qrLoading}
                onClick={() => {
                  const link = document.createElement('a');
                  link.href = qrData;
                  link.download = `${qrTable.tableNumber}-QR.png`;
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                }}
              >
                Download QR
              </button>

            </div>

          </section>
        </div>
      )}

    </div>
  );
}
