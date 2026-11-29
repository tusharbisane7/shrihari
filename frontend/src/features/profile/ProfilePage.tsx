import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  UserRound,
  Phone,
  MessageCircle,
  Mail,
  Headphones,
  ChevronRight,
  ShieldCheck,
  LogOut,
  CheckCircle2,
  Zap,
  QrCode,
} from 'lucide-react';

import { getSession, endSession } from '../../utils/session';
import { api } from '../../services/api';
import SectionTitle from '../../components/SectionTitle';

import './ProfilePage.scss';

interface SettingsResponse {
  success: boolean;
  settings: {
    restaurantName?: string;
    phone?: string;
  };
}

export default function ProfilePage() {
  const s = getSession();
  const nav = useNavigate();

  const [name, setName] = useState(s?.name || '');
  const [restaurantName, setRestaurantName] = useState('SHRI HARI');
  const [supportPhone, setSupportPhone] = useState('');
  const [saved, setSaved] = useState(false);

  const tableLabel =
    s?.table || localStorage.getItem('qrTable') || '2';

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const response = await api<SettingsResponse>('/settings');

        if (!active) return;

        setRestaurantName(
          response.settings?.restaurantName?.trim() || 'SHRI HARI'
        );

        setSupportPhone(response.settings?.phone?.trim() || '');
      } catch (error) {
        console.error(
          'Unable to load restaurant support details:',
          error
        );
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  const saveProfile = () => {
    if (!name.trim()) {
      alert('Please enter your name.');
      return;
    }

    if (s) {
      localStorage.setItem(
        'qrDineSession',
        JSON.stringify({
          ...s,
          name: name.trim(),
        })
      );
    }

    setName(name.trim());
    setSaved(true);

    setTimeout(() => setSaved(false), 2500);
  };

  const phoneDigits = supportPhone.replace(/\D/g, '');

  const whatsappNumber = phoneDigits.startsWith('91')
    ? phoneDigits
    : phoneDigits
      ? `91${phoneDigits}`
      : '';

  const initials = (name.trim() || 'G')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="page-wrap profile-page">
      <div className="profile-page-head">
        <span className="profile-eyebrow">
          {restaurantName.toUpperCase()} · TABLE {tableLabel}
        </span>
        <SectionTitle
          title="Your profile"
          description="Manage your ordering session and get instant assistance."
        />
      </div>

      {/* GOLDEN-AMBER DINER BANNER */}
      <section className="profile-hero-banner">
        <div className="banner-ambient-orb" aria-hidden="true" />

        <div className="profile-hero-row">
          <div className="profile-avatar-badge">{initials || 'SH'}</div>

          <div className="profile-hero-info">
            <div className="active-diner-pill">
              <span className="live-dot" aria-hidden="true" />
              ACTIVE DINER · TABLE {tableLabel}
            </div>
            <h2>{name.trim() || 'Guest'}</h2>
            <p>{restaurantName} Guest Session</p>
          </div>
        </div>

        <div className="profile-hero-stats">
          <div className="stat-chip">
            <QrCode size={14} />
            <span>Table {tableLabel} Connected</span>
          </div>
          <div className="stat-chip">
            <Zap size={14} />
            <span>10–15 mins Avg Serve</span>
          </div>
        </div>
      </section>

      {/* PROFILE DETAILS CARD */}
      <section className="profile-card" style={{ animationDelay: '60ms' }}>
        <div className="profile-card-heading">
          <div className="profile-avatar">
            <UserRound size={19} />
          </div>

          <div>
            <span>YOUR ACCOUNT</span>
            <h3>Diner details</h3>
            <p>Update the name shown on your table orders.</p>
          </div>
        </div>

        <div className="profile-divider" />

        <label className="form-label">
          <span>Your name</span>

          <div className="profile-input-shell">
            <UserRound size={16} />
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              maxLength={80}
            />
          </div>
        </label>

        <div className="profile-detail-row">
          <div>
            <span>Assigned table</span>
            <small>Your table is locked for this QR session.</small>
          </div>

          <b>
            Table {tableLabel}
            <ShieldCheck size={15} />
          </b>
        </div>

        <button
          className={`primary-btn full-btn profile-save-button ${
            saved ? 'is-saved' : ''
          }`}
          type="button"
          onClick={saveProfile}
        >
          {saved ? (
            <>
              <CheckCircle2 size={17} />
              Changes saved
            </>
          ) : (
            'Save changes'
          )}
        </button>
      </section>

      {/* CUSTOMER SUPPORT */}
      <section
        className="profile-support-card"
        style={{ animationDelay: '120ms' }}
      >
        <div className="profile-support-heading">
          <div className="profile-support-icon">
            <Headphones size={20} />
          </div>

          <div>
            <span>CUSTOMER CARE</span>
            <h3>Need any help?</h3>
            <p>
              Contact {restaurantName} for assistance with your order.
            </p>
          </div>
        </div>

        <div className="profile-support-options">
          {supportPhone && (
            <>
              <a
                href={`tel:${supportPhone.replace(/[^\d+]/g, '')}`}
                className="profile-support-option"
              >
                <span className="support-option-icon call">
                  <Phone size={18} />
                </span>

                <span className="support-option-info">
                  <b>Call restaurant</b>
                  <small>{supportPhone}</small>
                </span>

                <ChevronRight size={18} />
              </a>

              <a
                href={`https://wa.me/${whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="profile-support-option"
              >
                <span className="support-option-icon whatsapp">
                  <MessageCircle size={18} />
                </span>

                <span className="support-option-info">
                  <b>WhatsApp support</b>
                  <small>Chat with our restaurant team</small>
                </span>

                <ChevronRight size={18} />
              </a>
            </>
          )}

          <a
            href={`mailto:?subject=${encodeURIComponent(
              `Customer Support - ${restaurantName}`
            )}`}
            className="profile-support-option"
          >
            <span className="support-option-icon email">
              <Mail size={18} />
            </span>

            <span className="support-option-info">
              <b>Email support</b>
              <small>Contact us through email</small>
            </span>

            <ChevronRight size={18} />
          </a>
        </div>

        {!supportPhone && (
          <p className="profile-support-note">
            Restaurant phone support details are not configured yet.
            Please ask restaurant staff for assistance.
          </p>
        )}

        <div className="profile-support-footer">
          <ShieldCheck size={15} />
          <span>We're here to make your dining experience better.</span>
        </div>
      </section>

      {/* END SESSION */}
      <section
        className="profile-session-card"
        style={{ animationDelay: '180ms' }}
      >
        <div>
          <b>End ordering session</b>
          <p>Finish your current session and return to login.</p>
        </div>

        <button
          type="button"
          className="profile-logout-button"
          onClick={() => {
            if (
              window.confirm('Are you sure you want to end this session?')
            ) {
              endSession();
              nav('/login');
            }
          }}
        >
          <LogOut size={16} />
          End session
        </button>
      </section>
    </div>
  );
}