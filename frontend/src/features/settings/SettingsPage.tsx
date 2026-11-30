import { useEffect, useState, type FormEvent } from 'react';

import {
  Store,
  CreditCard,
  Phone,
  MapPin,
  Clock3,
  Save,
  CheckCircle2,
  RotateCcw,
  AlertCircle,
  ReceiptText,
  CalendarDays,
  Power,
  Check,
} from 'lucide-react';

import SectionTitle from '../../components/SectionTitle';
import { api } from '../../services/api';

import './SettingsPage.scss';

// =====================================================
// TYPES
// =====================================================

type ShopStatus = 'auto' | 'open' | 'closed';

interface ShopTiming {
  day: number;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

interface RestaurantSettings {
  restaurantName: string;
  logo: string;
  address: string;
  pincode: string;
  phone: string;
  upiId: string;
  sessionHours: number;
  receiptFooter: string;

  shopStatus: ShopStatus;
  shopTimings: ShopTiming[];
}

interface SettingsResponse {
  success: boolean;
  message?: string;
  settings: Partial<RestaurantSettings>;
}

// =====================================================
// CONSTANTS
// =====================================================

const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const createDefaultShopTimings = (): ShopTiming[] =>
  DAYS.map((_, day) => ({
    day,
    isOpen: true,
    openTime: '09:00',
    closeTime: '22:00',
  }));

const createDefaultSettings = (): RestaurantSettings => ({
  restaurantName: 'SHRI HARI',
  logo: '',
  address: '',
  pincode: '',
  phone: '',
  upiId: 'restaurant@upi',
  sessionHours: 5,
  receiptFooter: 'Thank you for visiting!',

  shopStatus: 'auto',
  shopTimings: createDefaultShopTimings(),
});

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

// =====================================================
// NORMALIZE SETTINGS
// =====================================================

function normalizeSettings(
  input: Partial<RestaurantSettings>
): RestaurantSettings {
  const defaults = createDefaultSettings();

  const validStatus: ShopStatus =
    input.shopStatus === 'open' ||
    input.shopStatus === 'closed' ||
    input.shopStatus === 'auto'
      ? input.shopStatus
      : 'auto';

  const validTimings =
    Array.isArray(input.shopTimings) &&
    input.shopTimings.length === 7 &&
    new Set(input.shopTimings.map((item) => item.day)).size === 7
      ? [...input.shopTimings].sort((a, b) => a.day - b.day)
      : createDefaultShopTimings();

  return {
    ...defaults,
    ...input,
    shopStatus: validStatus,
    shopTimings: validTimings,
  };
}

// =====================================================
// SHOP AVAILABILITY PREVIEW
// =====================================================

function getShopPreview(settings: RestaurantSettings) {
  if (settings.shopStatus === 'open') {
    return {
      isOpen: true,
      title: 'Accepting orders',
      description: 'Your restaurant is manually set to open.',
    };
  }

  if (settings.shopStatus === 'closed') {
    return {
      isOpen: false,
      title: 'Currently closed',
      description: 'Your restaurant is manually set to closed.',
    };
  }

  const now = new Date();

  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const weekday = parts.find((part) => part.type === 'weekday')?.value;
  const hour = Number(parts.find((part) => part.type === 'hour')?.value);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value);

  const day = DAYS.indexOf(weekday || '');
  const currentMinutes = hour * 60 + minute;

  const today = settings.shopTimings.find((timing) => timing.day === day);

  if (today?.isOpen) {
    const opening = timeToMinutes(today.openTime);
    const closing = timeToMinutes(today.closeTime);

    if (currentMinutes >= opening && currentMinutes < closing) {
      return {
        isOpen: true,
        title: 'Accepting orders',
        description: `Today's hours: ${today.openTime} – ${today.closeTime}`,
      };
    }
  }

  return {
    isOpen: false,
    title: 'Currently closed',
    description: 'Customers can browse the menu but cannot place orders.',
  };
}

// =====================================================
// COMPONENT
// =====================================================

export default function SettingsPage() {
  const [settings, setSettings] = useState<RestaurantSettings>(
    createDefaultSettings
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const loadSettings = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api<SettingsResponse>('/settings');

      if (response.success && response.settings) {
        setSettings(normalizeSettings(response.settings));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load restaurant settings.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  const updateField = <K extends keyof RestaurantSettings>(
    field: K,
    value: RestaurantSettings[K]
  ) => {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSaved(false);
    setError('');
  };

  const updateShopTiming = (
    day: number,
    field: keyof ShopTiming,
    value: string | boolean
  ) => {
    setSettings((previous) => ({
      ...previous,
      shopTimings: previous.shopTimings.map((timing) =>
        timing.day === day
          ? {
              ...timing,
              [field]: value,
            }
          : timing
      ),
    }));

    setSaved(false);
    setError('');
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!settings.restaurantName.trim()) {
      setError('Please enter your restaurant name.');
      return;
    }

    if (!settings.upiId.trim()) {
      setError('Please enter your restaurant UPI ID.');
      return;
    }

    if (
      settings.phone.trim() &&
      !/^[+]?[\d\s-]{10,15}$/.test(settings.phone.trim())
    ) {
      setError('Please enter a valid phone number.');
      return;
    }

    if (
      settings.pincode.trim() &&
      !/^\d{6}$/.test(settings.pincode.trim())
    ) {
      setError('Please enter a valid 6-digit pincode.');
      return;
    }

    if (settings.shopTimings.length !== 7) {
      setError('Please configure all seven days.');
      return;
    }

    for (const timing of settings.shopTimings) {
      if (
        !Number.isInteger(timing.day) ||
        timing.day < 0 ||
        timing.day > 6 ||
        !TIME_REGEX.test(timing.openTime) ||
        !TIME_REGEX.test(timing.closeTime)
      ) {
        setError(
          `Please check the shop timings for ${DAYS[timing.day] || 'a day'}.`
        );
        return;
      }

      if (
        timing.isOpen &&
        timeToMinutes(timing.closeTime) <= timeToMinutes(timing.openTime)
      ) {
        setError(
          `Closing time must be later than opening time on ${DAYS[timing.day]}.`
        );
        return;
      }
    }

    try {
      setSaving(true);
      setSaved(false);
      setError('');

      const payload: RestaurantSettings = {
        ...settings,
        restaurantName: settings.restaurantName.trim(),
        upiId: settings.upiId.trim(),
        shopTimings: [...settings.shopTimings].sort(
          (a, b) => a.day - b.day
        ),
      };

      const response = await api<SettingsResponse>('/settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });

      if (!response.success) {
        throw new Error(response.message || 'Unable to save settings.');
      }

      if (response.settings) {
        setSettings(normalizeSettings(response.settings));
      }

      setSaved(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save restaurant settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!window.confirm('Reset all settings in this form to their defaults?')) {
      return;
    }

    setSettings(createDefaultSettings());
    setSaved(false);
    setError('');
  };

  if (loading) {
    return (
      <div className="settings-page">
        <SectionTitle
          eyebrow="CONFIGURATION"
          title="Restaurant settings"
          description="Manage your restaurant information and preferences."
        />

        <div className="settings-loading">
          <div className="settings-spinner" />
          <p>Loading restaurant settings...</p>
        </div>
      </div>
    );
  }

  const shopPreview = getShopPreview(settings);

  return (
    <div className="settings-page">
      <SectionTitle
        eyebrow="CONFIGURATION"
        title="Restaurant settings"
        description="Manage your restaurant identity, shop availability, payment details and customer preferences."
      />

      <form className="settings-layout" onSubmit={handleSave}>
        <div className="settings-main">
          {/* RESTAURANT INFORMATION */}
          <section className="settings-card">
            <div className="settings-card-header">
              <div className="settings-icon">
                <Store size={19} />
              </div>

              <div>
                <h3>Restaurant information</h3>
                <p>
                  Basic information displayed throughout your restaurant
                  experience.
                </p>
              </div>
            </div>

            <div className="settings-fields">
              <label className="settings-field">
                <span>
                  Restaurant name <b>*</b>
                </span>

                <input
                  value={settings.restaurantName}
                  onChange={(e) =>
                    updateField('restaurantName', e.target.value)
                  }
                  placeholder="Enter restaurant name"
                  required
                />
              </label>

              <label className="settings-field">
                <span>Restaurant phone number</span>

                <div className="settings-input-icon">
                  <Phone size={17} />

                  <input
                    type="tel"
                    value={settings.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="Enter contact number"
                  />
                </div>
              </label>

              <label className="settings-field full-width">
                <span>Restaurant address</span>

                <div className="settings-input-icon settings-textarea-icon">
                  <MapPin size={17} />

                  <textarea
                    rows={3}
                    value={settings.address}
                    onChange={(e) => updateField('address', e.target.value)}
                    placeholder="Enter complete restaurant address"
                  />
                </div>
              </label>

              <label className="settings-field">
                <span>Pincode</span>

                <input
                  value={settings.pincode}
                  maxLength={6}
                  inputMode="numeric"
                  onChange={(e) =>
                    updateField(
                      'pincode',
                      e.target.value.replace(/\D/g, '')
                    )
                  }
                  placeholder="6-digit pincode"
                />
              </label>
            </div>
          </section>

          {/* SHOP AVAILABILITY & TIMINGS */}
          <section className="settings-card shop-timings-card">
            <div className="settings-card-header">
              <div className="settings-icon">
                <Clock3 size={19} />
              </div>

              <div>
                <h3>Shop availability & timings</h3>
                <p>Control when customers can browse and place orders.</p>
              </div>
            </div>

            <div className="shop-availability-control">
              <div className="shop-availability-heading">
                <div>
                  <h4>Shop status</h4>
                  <p>Choose how your restaurant accepts orders.</p>
                </div>

                <span
                  className={`shop-current-status ${
                    shopPreview.isOpen ? 'is-open' : 'is-closed'
                  }`}
                >
                  <i aria-hidden="true" />
                  <span>{shopPreview.title}</span>
                </span>
              </div>

              <div className="shop-status-options">
                <button
                  type="button"
                  className={`shop-status-option ${
                    settings.shopStatus === 'auto' ? 'active' : ''
                  }`}
                  onClick={() => updateField('shopStatus', 'auto')}
                >
                  <CalendarDays size={18} />
                  <span>
                    <strong>Automatic</strong>
                    <small>Follow weekly timings</small>
                  </span>
                  {settings.shopStatus === 'auto' && <Check size={16} />}
                </button>

                <button
                  type="button"
                  className={`shop-status-option ${
                    settings.shopStatus === 'open' ? 'active' : ''
                  }`}
                  onClick={() => updateField('shopStatus', 'open')}
                >
                  <Power size={18} />
                  <span>
                    <strong>Manually Open</strong>
                    <small>Accept orders now</small>
                  </span>
                  {settings.shopStatus === 'open' && <Check size={16} />}
                </button>

                <button
                  type="button"
                  className={`shop-status-option ${
                    settings.shopStatus === 'closed' ? 'active' : ''
                  }`}
                  onClick={() => updateField('shopStatus', 'closed')}
                >
                  <Power size={18} />
                  <span>
                    <strong>Manually Closed</strong>
                    <small>Stop accepting orders</small>
                  </span>
                  {settings.shopStatus === 'closed' && <Check size={16} />}
                </button>
              </div>

              <div className="shop-timing-note">
                <Clock3 size={16} />
                <span>
                  Manual Open and Closed override the weekly schedule.
                  Automatic mode follows the timings configured below. Changes
                  take effect after saving.
                </span>
              </div>
            </div>

            <div className="shop-schedule-heading">
              <div>
                <h4>Weekly schedule</h4>
                <p>Set your opening and closing hours for each day.</p>
              </div>
            </div>

            <div className="shop-schedule-list">
              {DAYS.map((day, index) => {
                const timing =
                  settings.shopTimings.find(
                    (item) => item.day === index
                  ) || {
                    day: index,
                    isOpen: false,
                    openTime: '09:00',
                    closeTime: '22:00',
                  };

                return (
                  <div className="shop-schedule-row" key={day}>
                    <div className="shop-day-name">
                      <strong>{day}</strong>
                      <small>{timing.isOpen ? 'Open' : 'Day off'}</small>
                    </div>

                    <label
                      className="shop-day-toggle"
                      aria-label={`${day} availability`}
                    >
                      <input
                        type="checkbox"
                        checked={timing.isOpen}
                        onChange={(e) =>
                          updateShopTiming(index, 'isOpen', e.target.checked)
                        }
                      />
                      <span />
                    </label>

                    {timing.isOpen ? (
                      <div className="shop-time-inputs">
                        <label>
                          <small>Opening time</small>
                          <input
                            type="time"
                            value={timing.openTime}
                            onChange={(e) =>
                              updateShopTiming(
                                index,
                                'openTime',
                                e.target.value
                              )
                            }
                          />
                        </label>

                        <span className="shop-time-separator">to</span>

                        <label>
                          <small>Closing time</small>
                          <input
                            type="time"
                            value={timing.closeTime}
                            onChange={(e) =>
                              updateShopTiming(
                                index,
                                'closeTime',
                                e.target.value
                              )
                            }
                          />
                        </label>
                      </div>
                    ) : (
                      <span className="shop-closed-label">
                        Closed for the day
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="shop-timing-note">
              <AlertCircle size={16} />
              <span>
                All timings use Indian Standard Time (IST). This version
                supports same-day opening and closing hours. Set closing time
                later than opening time.
              </span>
            </div>
          </section>

          {/* PAYMENT INFORMATION */}
          <section className="settings-card">
            <div className="settings-card-header">
              <div className="settings-icon">
                <CreditCard size={19} />
              </div>

              <div>
                <h3>Payment information</h3>
                <p>Configure your restaurant payment details.</p>
              </div>
            </div>

            <div className="settings-fields">
              <label className="settings-field full-width">
                <span>
                  Restaurant UPI ID <b>*</b>
                </span>

                <input
                  value={settings.upiId}
                  onChange={(e) => updateField('upiId', e.target.value)}
                  placeholder="example@upi"
                  required
                />

                <small>
                  This is the UPI ID saved in your restaurant settings.
                </small>
              </label>
            </div>
          </section>

          {/* CUSTOMER SESSION */}
          <section className="settings-card">
            <div className="settings-card-header">
              <div className="settings-icon">
                <Clock3 size={19} />
              </div>

              <div>
                <h3>Customer session</h3>
                <p>
                  Configure the preferred duration of a customer table
                  session.
                </p>
              </div>
            </div>

            <div className="settings-fields">
              <label className="settings-field full-width">
                <span>Session duration</span>

                <select
                  value={settings.sessionHours}
                  onChange={(e) =>
                    updateField('sessionHours', Number(e.target.value))
                  }
                >
                  <option value={1}>1 hour</option>
                  <option value={3}>3 hours</option>
                  <option value={5}>5 hours</option>
                  <option value={8}>8 hours</option>
                </select>

                <small>
                  Your customer session creation logic reads this setting to
                  enforce the selected duration.
                </small>
              </label>
            </div>
          </section>

          {/* RECEIPT PREFERENCES */}
          <section className="settings-card">
            <div className="settings-card-header">
              <div className="settings-icon">
                <ReceiptText size={19} />
              </div>

              <div>
                <h3>Receipt preferences</h3>
                <p>Customize the message printed on customer receipts.</p>
              </div>
            </div>

            <div className="settings-fields">
              <label className="settings-field full-width">
                <span>Receipt footer</span>

                <input
                  value={settings.receiptFooter}
                  onChange={(e) =>
                    updateField('receiptFooter', e.target.value)
                  }
                  placeholder="Thank you for visiting!"
                />
              </label>
            </div>
          </section>

          {error && (
            <div className="settings-message error" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {saved && (
            <div className="settings-message success" role="status">
              <CheckCircle2 size={18} />
              <span>Settings saved successfully to the database.</span>
            </div>
          )}

          <div className="settings-actions">
            <button
              type="button"
              className="settings-reset-btn"
              onClick={handleReset}
              disabled={saving}
            >
              <RotateCcw size={16} />
              <span>Reset form</span>
            </button>

            <button
              type="submit"
              className="settings-save-btn"
              disabled={saving}
            >
              <Save size={17} />
              <span>{saving ? 'Saving...' : 'Save settings'}</span>
            </button>
          </div>
        </div>

        {/* LIVE PREVIEW SIDEBAR */}
        <aside className="settings-sidebar">
          <div className="settings-preview-card">
            <div className="preview-top-row">
              <span className="preview-label">RESTAURANT PREVIEW</span>

              <span className="preview-live-chip">
                <i aria-hidden="true" />
                LIVE
              </span>
            </div>

            <div className="preview-logo">
              <Store size={23} />
            </div>

            <h3>{settings.restaurantName || 'Your restaurant'}</h3>

            <p>
              {settings.address ||
                'Your restaurant address will appear here.'}
            </p>

            {settings.pincode && (
              <p className="preview-pincode">PIN: {settings.pincode}</p>
            )}

            <div className="preview-divider" />

            <div className="preview-detail">
              <Phone size={15} />
              <span>{settings.phone || 'Phone number not added'}</span>
            </div>

            <div className="preview-detail">
              <CreditCard size={15} />
              <span>{settings.upiId || 'UPI ID not added'}</span>
            </div>

            <div className="preview-detail">
              <Clock3 size={15} />
              <span>{settings.sessionHours} hour session</span>
            </div>

            <div
              className={`shop-preview-status ${
                shopPreview.isOpen ? 'is-open' : 'is-closed'
              }`}
            >
              <span className="shop-status-indicator" />

              <div>
                <strong>{shopPreview.title}</strong>
                <small>{shopPreview.description}</small>
              </div>
            </div>

            {(() => {
              const today = new Date();

              const weekday = new Intl.DateTimeFormat('en-IN', {
                timeZone: 'Asia/Kolkata',
                weekday: 'long',
              }).format(today);

              const dayIndex = DAYS.indexOf(weekday);

              const todayTiming = settings.shopTimings.find(
                (item) => item.day === dayIndex
              );

              return (
                <div className="preview-detail">
                  <CalendarDays size={15} />

                  <span>
                    {todayTiming?.isOpen
                      ? `${todayTiming.openTime} – ${todayTiming.closeTime}`
                      : 'Closed today'}
                  </span>
                </div>
              );
            })()}
          </div>

          <div className="settings-info-card">
            <div className="info-heading">
              <span className="info-blinker-dot" />
              <CheckCircle2 size={17} />
              <span>Database connected</span>
            </div>

            <p>
              Your restaurant settings are loaded from and saved to your
              backend database.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}