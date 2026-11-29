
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
} from 'lucide-react';

import SectionTitle from '../../components/SectionTitle';
import { api } from '../../services/api';
import './SettingsPage.scss';

interface RestaurantSettings {
  restaurantName: string;
  logo: string;
  address: string;
  pincode: string;
  phone: string;
  upiId: string;
  sessionHours: number;
  receiptFooter: string;
}

interface SettingsResponse {
  success: boolean;
  message?: string;
  settings: Partial<RestaurantSettings>;
}

const defaultSettings: RestaurantSettings = {
  restaurantName: 'QR Dine',
  logo: '',
  address: '',
  pincode: '',
  phone: '',
  upiId: 'restaurant@upi',
  sessionHours: 5,
  receiptFooter: 'Thank you for visiting!',
};

export default function SettingsPage() {
  const [settings, setSettings] =
    useState<RestaurantSettings>(defaultSettings);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  // Load settings from backend
  const loadSettings = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api<SettingsResponse>('/settings');

      if (response.success && response.settings) {
        setSettings({
          ...defaultSettings,
          ...response.settings,
        });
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

  // Save settings to MongoDB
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

    try {
      setSaving(true);
      setSaved(false);
      setError('');

      const response = await api<SettingsResponse>('/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });

      if (!response.success) {
        throw new Error(response.message || 'Unable to save settings.');
      }

      if (response.settings) {
        setSettings({
          ...defaultSettings,
          ...response.settings,
        });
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
    setSettings(defaultSettings);
    setSaved(false);
    setError('');
  };

  if (loading) {
    return (
      <div className="settings-page">
        <SectionTitle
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

  return (
    <div className="settings-page">
      <SectionTitle
        title="Restaurant settings"
        description="Manage your restaurant identity, payment details and customer session preferences."
      />

      <form className="settings-layout" onSubmit={handleSave}>
        <div className="settings-main">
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
                <span>Restaurant name <b>*</b></span>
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
                    onChange={(e) =>
                      updateField('phone', e.target.value)
                    }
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
                    onChange={(e) =>
                      updateField('address', e.target.value)
                    }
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
                <span>Restaurant UPI ID <b>*</b></span>
                <input
                  value={settings.upiId}
                  onChange={(e) =>
                    updateField('upiId', e.target.value)
                  }
                  placeholder="example@upi"
                  required
                />
                <small>
                  This is the UPI ID saved in your restaurant settings.
                </small>
              </label>
            </div>
          </section>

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
                  Saved to MongoDB. Your customer session creation logic
                  must read this setting to enforce the selected duration.
                </small>
              </label>
            </div>
          </section>

          <section className="settings-card">
            <div className="settings-card-header">
              <div className="settings-icon">
                <Store size={19} />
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
            <div className="settings-message error">
              {error}
            </div>
          )}

          {saved && (
            <div className="settings-message success">
              <CheckCircle2 size={18} />
              Settings saved successfully to the database.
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
              Reset form
            </button>

            <button
              type="submit"
              className="settings-save-btn"
              disabled={saving}
            >
              <Save size={17} />
              {saving ? 'Saving...' : 'Save settings'}
            </button>
          </div>
        </div>

        <aside className="settings-sidebar">
          <div className="settings-preview-card">
            <span className="preview-label">RESTAURANT PREVIEW</span>

            <div className="preview-logo">
              <Store size={23} />
            </div>

            <h3>{settings.restaurantName || 'Your restaurant'}</h3>

            <p>
              {settings.address || 'Your restaurant address will appear here.'}
            </p>

            {settings.pincode && <p>{settings.pincode}</p>}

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
          </div>

          <div className="settings-info-card">
            <div className="info-heading">
              <CheckCircle2 size={17} />
              Database connected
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
