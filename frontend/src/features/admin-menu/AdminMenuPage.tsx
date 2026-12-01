
import { useEffect, useMemo, useState, type FormEvent } from 'react';

import {
  Plus,
  Search,
  Trash2,
  Pencil,
  X,
  RefreshCw,
  Image as ImageIcon,
  Clock3,
  Tag,
  Utensils,
  CheckCircle2,
  AlertCircle,
  ChefHat,
} from 'lucide-react';

import SectionTitle from '../../components/SectionTitle';
import { api } from '../../services/api';
import type { MenuItem, DiscountType } from '../../services/menu';

import './AdminMenu.scss';

// =====================================================
// PREPARATION TIME OPTIONS
// =====================================================

const PREPARATION_TIMES = [2, 5, 10, 15, 20] as const;

// =====================================================
// TYPES
// =====================================================

type MenuForm = {
  name: string;
  category: string;
  description: string;
  image: string;
  halfPrice: string;
  fullPrice: string;
  discountType: DiscountType;
  discountValue: string;
  prepMinutes: string;
  available: boolean;
};

const emptyForm: MenuForm = {
  name: '',
  category: '',
  description: '',
  image: '',
  halfPrice: '',
  fullPrice: '',
  discountType: 'percentage',
  discountValue: '0',
  prepMinutes: '10',
  available: true,
};

// =====================================================
// COMPONENT
// =====================================================

export default function AdminMenuPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<MenuForm>(emptyForm);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // ===================================================
  // LOAD MENU
  // ===================================================

  const loadMenu = async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError('');

      const data = await api<MenuItem[]>('/menu');

      setItems(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load menu'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadMenu();
  }, []);

  // ===================================================
  // FORM HELPERS
  // ===================================================

  const updateField = (
    field: keyof MenuForm,
    value: string | boolean
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setError('');
  };

  const openAddForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
    setSuccess('');
    setShowForm(true);
  };

  const openEditForm = (item: MenuItem) => {
    setEditingId(item._id);

    const existingPrepTime = Number(item.prepMinutes ?? 10);

    setForm({
      name: item.name,
      category: item.category,
      description: item.description || '',
      image: item.image || '',

      halfPrice:
        item.halfPrice !== null && item.halfPrice !== undefined
          ? String(item.halfPrice)
          : '',

      fullPrice: String(item.fullPrice),

      discountType: item.discountType || 'percentage',

      discountValue: String(
        item.discountValue ?? item.discount ?? 0
      ),

      prepMinutes: String(
        PREPARATION_TIMES.includes(
          existingPrepTime as (typeof PREPARATION_TIMES)[number]
        )
          ? existingPrepTime
          : 10
      ),

      available: item.available,
    });

    setError('');
    setSuccess('');
    setShowForm(true);
  };

  // ===================================================
  // SAVE MENU ITEM
  // ===================================================

  const saveMenuItem = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!form.name.trim() || !form.category.trim()) {
      setError('Food name and category are required.');
      return;
    }

    const fullPrice = Number(form.fullPrice);

    const halfPrice =
      form.halfPrice.trim() === ''
        ? null
        : Number(form.halfPrice);

    const discountValue = Number(form.discountValue || 0);
    const prepMinutes = Number(form.prepMinutes);

    if (!Number.isFinite(fullPrice) || fullPrice < 0) {
      setError('Enter a valid full price.');
      return;
    }

    if (
      halfPrice !== null &&
      (!Number.isFinite(halfPrice) || halfPrice < 0)
    ) {
      setError('Enter a valid half price.');
      return;
    }

    if (!Number.isFinite(discountValue) || discountValue < 0) {
      setError('Enter a valid discount.');
      return;
    }

    if (
      form.discountType === 'percentage' &&
      discountValue > 100
    ) {
      setError('Percentage discount cannot exceed 100%.');
      return;
    }

    if (
      form.discountType === 'flat' &&
      discountValue > fullPrice
    ) {
      setError('Flat discount cannot exceed full price.');
      return;
    }

    if (
      !PREPARATION_TIMES.includes(
        prepMinutes as (typeof PREPARATION_TIMES)[number]
      )
    ) {
      setError(
        'Select a preparation time of 2, 5, 10, 15 or 20 minutes.'
      );
      return;
    }

    const payload = {
      name: form.name.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      image: form.image.trim(),
      halfPrice,
      fullPrice,
      discountType: form.discountType,
      discountValue,
      prepMinutes,
      available: form.available,
    };

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      if (editingId) {
        await api<MenuItem>(`/menu/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });

        setSuccess('Menu item updated successfully.');
      } else {
        await api<MenuItem>('/menu', {
          method: 'POST',
          body: JSON.stringify(payload),
        });

        setSuccess('New menu item added successfully.');
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);

      await loadMenu();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save menu item'
      );
    } finally {
      setSaving(false);
    }
  };

  // ===================================================
  // DELETE MENU ITEM
  // ===================================================

  const deleteMenuItem = async (id: string) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this food item?'
    );

    if (!confirmed) return;

    try {
      setDeletingId(id);
      setError('');
      setSuccess('');

      await api(`/menu/${id}`, {
        method: 'DELETE',
      });

      setItems((previous) =>
        previous.filter((item) => item._id !== id)
      );

      setSuccess('Menu item deleted successfully.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete item'
      );
    } finally {
      setDeletingId(null);
    }
  };

  // ===================================================
  // TOGGLE AVAILABILITY
  // ===================================================

  const toggleAvailability = async (item: MenuItem) => {
    try {
      setUpdatingId(item._id);
      setError('');
      setSuccess('');

      const updated = await api<MenuItem>(`/menu/${item._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          available: !item.available,
        }),
      });

      setItems((previous) =>
        previous.map((current) =>
          current._id === item._id ? updated : current
        )
      );

      setSuccess(
        `${item.name} is now ${
          updated.available ? 'available' : 'unavailable'
        }.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update availability'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  // ===================================================
  // FILTERING AND COUNTS
  // ===================================================

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) =>
      `${item.name} ${item.category}`
        .toLowerCase()
        .includes(query)
    );
  }, [items, search]);

  const availableCount = items.filter(
    (item) => item.available
  ).length;

  const unavailableCount = items.length - availableCount;

  const discountedCount = items.filter(
    (item) => (item.discountValue ?? item.discount ?? 0) > 0
  ).length;

  const formatDiscount = (item: MenuItem) => {
    const value = item.discountValue ?? item.discount ?? 0;

    if (!value) return '';

    return item.discountType === 'flat'
      ? `₹${value} OFF`
      : `${value}% OFF`;
  };

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <>
      <SectionTitle
        eyebrow="CATALOG MANAGEMENT"
        title="Menu management"
        description="Manage your food catalog, portion prices, discounts, preparation times and availability."
      />

      <div className="menu-admin">

        {/* STATS */}

        <div className="menu-admin-stats">

          <div className="menu-stat-card">
            <div className="menu-stat-icon total">
              <Utensils size={20} />
            </div>

            <div>
              <span>Total food items</span>
              <strong>{items.length}</strong>
              <small>In your menu catalog</small>
            </div>
          </div>

          <div className="menu-stat-card">
            <div className="menu-stat-icon available">
              <CheckCircle2 size={20} />
            </div>

            <div>
              <span>Available</span>
              <strong>{availableCount}</strong>
              <small>Visible to customers</small>
            </div>
          </div>

          <div className="menu-stat-card">
            <div className="menu-stat-icon unavailable">
              <AlertCircle size={20} />
            </div>

            <div>
              <span>Unavailable</span>
              <strong>{unavailableCount}</strong>
              <small>Currently hidden from customers</small>
            </div>
          </div>

          <div className="menu-stat-card">
            <div className="menu-stat-icon discount">
              <Tag size={20} />
            </div>

            <div>
              <span>Discounted items</span>
              <strong>{discountedCount}</strong>
              <small>Active menu discounts</small>
            </div>
          </div>

        </div>

        {/* TOOLBAR */}

        <div className="menu-admin-toolbar">

          <div className="menu-toolbar-heading">
            <div>
              <h2>Your food catalog</h2>
              <p>Manage everything customers can order.</p>
            </div>

            <span className="menu-item-count">
              {filteredItems.length} items
            </span>
          </div>

          <div className="menu-toolbar-actions">

            <div className="menu-admin-search">
              <Search size={18} />

              <input
                placeholder="Search food or category..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <button
              className="menu-refresh-button"
              type="button"
              onClick={() => loadMenu(true)}
              disabled={refreshing}
              title="Refresh menu"
            >
              <RefreshCw
                size={17}
                className={refreshing ? 'menu-spin' : ''}
              />
            </button>

            <button
              className="menu-add-button"
              type="button"
              onClick={openAddForm}
            >
              <Plus size={18} />
              Add food item
            </button>

          </div>
        </div>

        {/* ALERTS */}

        {error && (
          <div className="menu-admin-alert error">
            <AlertCircle size={17} />
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss error"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {success && (
          <div className="menu-admin-alert success">
            <CheckCircle2 size={17} />
            <span>{success}</span>

            <button
              type="button"
              onClick={() => setSuccess('')}
              aria-label="Dismiss message"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* EDITOR */}

        {showForm && (
          <form className="menu-editor" onSubmit={saveMenuItem}>

            <div className="menu-editor-heading">
              <div className="menu-editor-title">
                <span className="menu-editor-eyebrow">
                  {editingId ? 'UPDATE CATALOG' : 'NEW CATALOG ITEM'}
                </span>

                <h2>
                  {editingId ? 'Edit food item' : 'Add new food item'}
                </h2>

                <p>
                  Add food details, pricing and customer availability.
                </p>
              </div>

              <button
                type="button"
                className="menu-editor-close"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            {/* FOOD INFORMATION */}

            <div className="menu-editor-section">
              <div className="menu-section-heading">
                <span>01</span>
                <div>
                  <h3>Food information</h3>
                  <p>Basic details about your menu item.</p>
                </div>
              </div>

              <div className="menu-editor-grid">

                <label>
                  Food name <i>*</i>
                  <input
                    value={form.name}
                    onChange={(e) =>
                      updateField('name', e.target.value)
                    }
                    placeholder="e.g. Tarri Poha"
                    required
                    maxLength={100}
                  />
                </label>

                <label>
                  Category <i>*</i>
                  <input
                    value={form.category}
                    onChange={(e) =>
                      updateField('category', e.target.value)
                    }
                    placeholder="e.g. Breakfast"
                    required
                    maxLength={60}
                  />
                </label>

                <label className="menu-editor-full">
                  Description
                  <textarea
                    value={form.description}
                    onChange={(e) =>
                      updateField('description', e.target.value)
                    }
                    placeholder="Describe your food item..."
                    rows={3}
                    maxLength={500}
                  />
                </label>

                <label className="menu-editor-full">
                  Food image URL
                  <input
                    type="url"
                    value={form.image}
                    onChange={(e) =>
                      updateField('image', e.target.value)
                    }
                    placeholder="https://example.com/food-image.jpg"
                  />
                </label>

                {form.image.trim() && (
                  <div className="menu-image-preview">
                    <img
                      src={form.image}
                      alt="Food preview"
                      onError={(e) => {
                        e.currentTarget.style.visibility = 'hidden';
                      }}
                      onLoad={(e) => {
                        e.currentTarget.style.visibility = 'visible';
                      }}
                    />

                    <span>IMAGE PREVIEW</span>
                  </div>
                )}

              </div>
            </div>

            {/* PRICING */}

            <div className="menu-editor-section">
              <div className="menu-section-heading">
                <span>02</span>
                <div>
                  <h3>Pricing and offers</h3>
                  <p>Set your portion prices and promotional discounts.</p>
                </div>
              </div>

              <div className="menu-editor-grid">

                <label>
                  Half price (₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.halfPrice}
                    onChange={(e) =>
                      updateField('halfPrice', e.target.value)
                    }
                    placeholder="Optional"
                  />
                </label>

                <label>
                  Full price (₹) <i>*</i>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.fullPrice}
                    onChange={(e) =>
                      updateField('fullPrice', e.target.value)
                    }
                    placeholder="e.g. 50"
                    required
                  />
                </label>

                <label>
                  Discount type
                  <select
                    value={form.discountType}
                    onChange={(e) =>
                      updateField(
                        'discountType',
                        e.target.value as DiscountType
                      )
                    }
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="flat">Flat amount (₹)</option>
                  </select>
                </label>

                <label>
                  Discount value
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.discountValue}
                    onChange={(e) =>
                      updateField('discountValue', e.target.value)
                    }
                    placeholder={
                      form.discountType === 'percentage'
                        ? 'e.g. 10'
                        : 'e.g. 5'
                    }
                  />
                </label>

              </div>
            </div>

            {/* PREPARATION AND AVAILABILITY */}

            <div className="menu-editor-section">
              <div className="menu-section-heading">
                <span>03</span>
                <div>
                  <h3>Preparation and availability</h3>
                  <p>Set how long your kitchen needs to prepare this food.</p>
                </div>
              </div>

              <div className="menu-editor-grid">

                <label className="menu-preparation-field">
                  <span className="menu-preparation-label">
                    <ChefHat size={16} />
                    Preparation time
                  </span>

                  <select
                    value={form.prepMinutes}
                    onChange={(e) =>
                      updateField('prepMinutes', e.target.value)
                    }
                    required
                  >
                    {PREPARATION_TIMES.map((minutes) => (
                      <option key={minutes} value={String(minutes)}>
                        {minutes} minutes
                      </option>
                    ))}
                  </select>

                  <small>
                    This time will be used to calculate the customer's
                    estimated ready time.
                  </small>
                </label>

                <label className="menu-availability">
                  <span>Customer availability</span>

                  <span className="menu-availability-control">
                    <input
                      type="checkbox"
                      checked={form.available}
                      onChange={(e) =>
                        updateField('available', e.target.checked)
                      }
                    />

                    <span className="menu-toggle-track" />

                    <span>
                      {form.available ? 'Available' : 'Unavailable'}
                    </span>
                  </span>
                </label>

              </div>
            </div>

            {/* FORM ACTIONS */}

            <div className="menu-editor-actions">

              <button
                type="button"
                className="menu-cancel-button"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="menu-save-button"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <RefreshCw size={17} className="menu-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={17} />
                    {editingId ? 'Update food item' : 'Save food item'}
                  </>
                )}
              </button>

            </div>
          </form>
        )}

        {/* MENU LIST */}

        <div className="menu-admin-list">

          <div className="menu-list-heading">
            <div>
              <h2>All menu items</h2>
              <p>Your food items and their current prices.</p>
            </div>
          </div>

          {loading ? (
            <div className="menu-admin-state">
              <RefreshCw size={25} className="menu-spin" />
              <h3>Loading your menu</h3>
              <p>Please wait while we fetch your food items.</p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="menu-admin-state">
              <div className="menu-empty-icon">
                <ImageIcon size={28} />
              </div>

              <h3>
                {search ? 'No matching food items' : 'Your menu is empty'}
              </h3>

              <p>
                {search
                  ? 'Try another food name or category.'
                  : 'Add your first food item to start building your catalog.'}
              </p>

              {!search && (
                <button
                  type="button"
                  className="menu-add-button"
                  onClick={openAddForm}
                >
                  <Plus size={17} />
                  Add your first item
                </button>
              )}
            </div>
          ) : (
            <div className="menu-admin-grid-list">

              {filteredItems.map((item) => (
                <article className="menu-food-card" key={item._id}>

                  <div className="menu-food-image-wrap">
                    {item.image ? (
                      <img
                        className="menu-food-image"
                        src={item.image}
                        alt={item.name}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          e.currentTarget.nextElementSibling?.classList.add(
                            'visible'
                          );
                        }}
                      />
                    ) : null}

                    <div
                      className={`menu-food-image-fallback ${
                        item.image ? '' : 'visible'
                      }`}
                    >
                      <ImageIcon size={28} />
                    </div>

                    {(item.discountValue ?? item.discount ?? 0) > 0 && (
                      <span className="menu-food-discount">
                        <Tag size={12} />
                        {formatDiscount(item)}
                      </span>
                    )}

                    <span
                      className={`menu-food-status ${
                        item.available ? 'available' : 'unavailable'
                      }`}
                    >
                      <span />
                      {item.available ? 'Available' : 'Unavailable'}
                    </span>
                  </div>

                  <div className="menu-food-content">

                    <div className="menu-food-heading">
                      <div>
                        <span className="menu-food-category">
                          {item.category}
                        </span>

                        <h3>{item.name}</h3>
                      </div>

                      <span className="menu-food-time">
                        <Clock3 size={13} />
                        {PREPARATION_TIMES.includes(
                          Number(item.prepMinutes) as
                            (typeof PREPARATION_TIMES)[number]
                        )
                          ? `${item.prepMinutes} min`
                          : '10 min'}
                      </span>
                    </div>

                    {item.description && (
                      <p className="menu-food-description">
                        {item.description}
                      </p>
                    )}

                    <div className="menu-food-prices">
                      {item.halfPrice !== null &&
                        item.halfPrice !== undefined && (
                          <div>
                            <span>HALF</span>
                            <strong>₹{item.halfPrice}</strong>
                          </div>
                        )}

                      <div>
                        <span>FULL</span>
                        <strong>₹{item.fullPrice}</strong>
                      </div>
                    </div>

                    <div className="menu-food-actions">

                      <button
                        type="button"
                        className="menu-availability-button"
                        onClick={() => toggleAvailability(item)}
                        disabled={updatingId === item._id}
                      >
                        {updatingId === item._id ? (
                          <RefreshCw size={15} className="menu-spin" />
                        ) : (
                          <span
                            className={
                              item.available
                                ? 'menu-action-dot active'
                                : 'menu-action-dot'
                            }
                          />
                        )}

                        {updatingId === item._id
                          ? 'Updating'
                          : item.available
                            ? 'Available'
                            : 'Unavailable'}
                      </button>

                      <div className="menu-card-actions">

                        <button
                          type="button"
                          className="menu-card-icon edit"
                          title="Edit item"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => openEditForm(item)}
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          className="menu-card-icon delete"
                          title="Delete item"
                          aria-label={`Delete ${item.name}`}
                          onClick={() => deleteMenuItem(item._id)}
                          disabled={deletingId === item._id}
                        >
                          {deletingId === item._id ? (
                            <RefreshCw size={16} className="menu-spin" />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </button>

                      </div>
                    </div>
                  </div>
                </article>
              ))}

            </div>
          )}
        </div>

      </div>
    </>
  );
}
