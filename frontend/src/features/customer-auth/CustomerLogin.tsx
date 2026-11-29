import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  QrCode,
  UserRound,
  ChefHat,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

import { createSession } from '../../utils/session';
import './CustomerAuth.scss';

export default function CustomerLogin() {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [params] = useSearchParams();
  const nav = useNavigate();

  const table =
    params.get('table') ||
    localStorage.getItem('qrTable') ||
    'T01';

  const handleLogin = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!name.trim() || loading) return;

    try {
      setLoading(true);
      setError('');

      await createSession(name.trim(), table);

      nav('/menu');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to start your session.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="sh-login-screen">
      {/* Ambient floating background blobs & fresh herbs */}
      <div className="sh-bg-blob blob-top-left" aria-hidden="true" />
      <div className="sh-bg-blob blob-top-right" aria-hidden="true" />
      <div className="sh-bg-blob blob-bottom-left" aria-hidden="true" />

      {/* Floating blurred foreground leaf accents (matching reference depth) */}
      <svg
        className="sh-floating-leaf leaf-corner-tr"
        viewBox="0 0 64 64"
        aria-hidden="true"
      >
        <path
          d="M10 52 C12 22, 34 10, 56 8 C54 32, 42 50, 10 52 Z"
          fill="#2e8b3c"
        />
        <path
          d="M12 50 Q32 30 52 12"
          stroke="#86efac"
          strokeWidth="2"
          fill="none"
        />
      </svg>

      <svg
        className="sh-floating-leaf leaf-corner-bl"
        viewBox="0 0 64 64"
        aria-hidden="true"
      >
        <path
          d="M54 52 C52 22, 30 10, 8 8 C10 32, 22 50, 54 52 Z"
          fill="#15803d"
        />
        <path
          d="M52 50 Q32 30 12 12"
          stroke="#86efac"
          strokeWidth="2"
          fill="none"
        />
      </svg>

      <section className="sh-login-container">
        {/* TOP BRAND WORDMARK (Inspired by Fodie Header) */}
        <header className="sh-login-brand">
          <div className="sh-wordmark-row">
            <span className="sh-wordmark-dark">SHRI</span>
            <span className="sh-wordmark-accent">
              HARI
              <ChefHat
                className="sh-chef-hat-badge"
                size={21}
                strokeWidth={2.3}
              />
            </span>
          </div>
          <p className="sh-brand-motto">
            Pure Taste <span>•</span> Warm Hospitality
          </p>
        </header>

        {/* WHOLESOME INDIAN CULINARY HERO ILLUSTRATION (NO JUNK FOOD) */}
        <div className="sh-culinary-stage" aria-hidden="true">
          {/* Dynamic motion swooshes around the platter */}
          <svg
            className="sh-swoosh-svg"
            viewBox="0 0 360 220"
            fill="none"
          >
            <path
              className="swoosh-path-left"
              d="M78 52 C32 58, 22 98, 62 114"
              stroke="#f59e0b"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              className="swoosh-path-right"
              d="M292 108 C332 118, 336 154, 294 166"
              stroke="#0c831f"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </svg>

          {/* Floating Fresh Mint/Tulsi Leaf Left */}
          <div className="sh-float-element el-leaf-left">
            <svg viewBox="0 0 48 48" width="38" height="38">
              <path
                d="M8 40 C10 16, 26 8, 42 6 C40 24, 30 38, 8 40 Z"
                fill="#16a34a"
              />
              <path
                d="M10 38 Q24 23 39 9"
                stroke="#bbf7d0"
                strokeWidth="1.8"
                fill="none"
              />
            </svg>
          </div>

          {/* Floating Fresh Tomato / Saffron Slice Right */}
          <div className="sh-float-element el-spice-right">
            <svg viewBox="0 0 48 48" width="38" height="38">
              <circle cx="24" cy="24" r="17" fill="#dc2626" />
              <circle cx="24" cy="24" r="13.5" fill="#f87171" />
              <path
                d="M24 11 L24 37 M11 24 L37 24 M15 15 L33 33 M33 15 L15 33"
                stroke="#fef2f2"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Floating Basil Cluster Bottom Right */}
          <div className="sh-float-element el-herbs-br">
            <svg viewBox="0 0 56 44" width="46" height="36">
              <ellipse
                cx="18"
                cy="26"
                rx="13"
                ry="8"
                transform="rotate(-24 18 26)"
                fill="#15803d"
              />
              <ellipse
                cx="38"
                cy="26"
                rx="13"
                ry="8"
                transform="rotate(24 38 26)"
                fill="#16a34a"
              />
              <ellipse cx="28" cy="17" rx="9" ry="12" fill="#22c55e" />
            </svg>
          </div>

          {/* CENTERPIECE: WHOLESOME ROYAL INDIAN THALI & BRASS KULHAD */}
          <div className="sh-thali-centerpiece">
            {/* Soft warm backdrop halo */}
            <div className="sh-thali-halo" />

            {/* Rising warm aroma steam */}
            <div className="sh-steam-group">
              <span className="steam-line s1" />
              <span className="steam-line s2" />
              <span className="steam-line s3" />
            </div>

            <svg
              className="sh-thali-svg"
              viewBox="0 0 320 200"
              fill="none"
            >
              {/* Soft ground shadow */}
              <ellipse
                cx="160"
                cy="182"
                rx="126"
                ry="12"
                fill="rgba(120, 53, 15, 0.14)"
              />

              {/* Wooden Serving Platter Base */}
              <rect
                x="34"
                y="162"
                width="252"
                height="16"
                rx="8"
                fill="#92400e"
              />
              <rect
                x="38"
                y="159"
                width="244"
                height="8"
                rx="4"
                fill="#b45309"
              />

              {/* Golden Brass Thali Plate */}
              <ellipse
                cx="142"
                cy="146"
                rx="96"
                ry="22"
                fill="#f59e0b"
              />
              <ellipse
                cx="142"
                cy="142"
                rx="90"
                ry="18"
                fill="#fde68a"
              />

              {/* Katori 1: Golden Dal Tadka */}
              <path
                d="M78 118 C78 134, 114 134, 114 118 Z"
                fill="#d97706"
              />
              <ellipse cx="96" cy="118" rx="18" ry="6.5" fill="#fbbf24" />
              <circle cx="94" cy="118" r="2.5" fill="#dc2626" />
              <circle cx="100" cy="117" r="2" fill="#16a34a" />

              {/* Katori 2: Rich Paneer / Matar Sabzi */}
              <path
                d="M122 108 C122 125, 162 125, 162 108 Z"
                fill="#b45309"
              />
              <ellipse cx="142" cy="108" rx="20" ry="7" fill="#ea580c" />
              <rect
                x="136"
                y="105"
                width="5"
                height="4"
                rx="1"
                fill="#fef3c7"
              />
              <rect
                x="144"
                y="106"
                width="5"
                height="4"
                rx="1"
                fill="#fef3c7"
              />
              <circle cx="141" cy="108" r="1.8" fill="#16a34a" />

              {/* Katori 3: Fresh Mint Chutney */}
              <path
                d="M170 118 C170 133, 204 133, 204 118 Z"
                fill="#1f2937"
              />
              <ellipse cx="187" cy="118" rx="17" ry="6" fill="#16a34a" />

              {/* Warm Whole-Wheat Phulka / Roti Stack */}
              <ellipse
                cx="126"
                cy="140"
                rx="34"
                ry="11"
                fill="#f3d098"
                stroke="#d97706"
                strokeWidth="1.2"
              />
              <ellipse
                cx="132"
                cy="135"
                rx="32"
                ry="10"
                fill="#fde68a"
                stroke="#d97706"
                strokeWidth="1.2"
              />
              {/* Roasted phulka spots */}
              <circle cx="124" cy="134" r="2.2" fill="#b45309" opacity="0.6" />
              <circle cx="138" cy="136" r="2.6" fill="#b45309" opacity="0.55" />
              <circle cx="131" cy="132" r="1.8" fill="#b45309" opacity="0.5" />

              {/* Steamed Jeera Rice Mound */}
              <path
                d="M162 145 C164 127, 202 127, 204 145 Z"
                fill="#ffffff"
              />
              <circle cx="183" cy="131" r="2.5" fill="#16a34a" />

              {/* Clay Kulhad Masala Chai Cup on Right */}
              <path
                d="M234 106 L272 106 L266 156 C265 160, 241 160, 240 156 Z"
                fill="#c2410c"
              />
              <path
                d="M235 113 L271 113 L270 119 L236 119 Z"
                fill="#fed7aa"
                opacity="0.45"
              />
              <ellipse cx="253" cy="106" rx="19" ry="5.5" fill="#9a3412" />
              <ellipse cx="253" cy="106.5" rx="15.5" ry="4" fill="#d97706" />
            </svg>
          </div>
        </div>

        {/* EDITORIAL DISPLAY HEADLINE (Matching Reference Typography) */}
        <div className="sh-editorial-head">
          <h1>
            Good food is just
            <br />a <span>table away</span>
          </h1>
          <p>Enter your name to explore our fresh menu & order.</p>
        </div>

        {/* LOGIN FORM CARD */}
        <form className="sh-login-form" onSubmit={handleLogin} noValidate>
          {/* Floating Label Input Card (Matching Reference Input Box) */}
          <div className="sh-input-card">
            <label htmlFor="customer-name-input">Your full name</label>
            <div className="sh-input-row">
              <span className="sh-input-prefix">
                <UserRound size={17} />
              </span>
              <span className="sh-input-divider" />
              <input
                id="customer-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                maxLength={40}
                autoFocus
                autoComplete="name"
              />
            </div>
          </div>

          {error && (
            <p className="sh-auth-error" role="alert">
              {error}
            </p>
          )}

          {/* Primary Emerald-Green CTA Button */}
          <button
            type="submit"
            className="sh-continue-btn"
            disabled={!name.trim() || loading}
          >
            {loading ? (
              <span className="sh-btn-dots">
                Starting table session
                <i />
                <i />
                <i />
              </span>
            ) : (
              <>
                <span>Continue to Menu</span>
                <ArrowRight size={19} strokeWidth={2.6} />
              </>
            )}
          </button>

          {/* Divider ("table session details") */}
          <div className="sh-form-divider">
            <span />
            <small>table session details</small>
            <span />
          </div>

          {/* 2-Column Info Pills (Matching Reference Bottom Dual Cards) */}
          <div className="sh-session-pills-grid">
            <div className="sh-info-pill">
              <span className="pill-icon amber">
                <QrCode size={16} />
              </span>
              <div>
                <strong>Table {table}</strong>
                <small>QR Verified</small>
              </div>
            </div>

            <div className="sh-info-pill">
              <span className="pill-icon green">
                <Sparkles size={16} />
              </span>
              <div>
                <strong>10–15 mins</strong>
                <small>Fresh Serve</small>
              </div>
            </div>
          </div>

          {/* Footer Note */}
          <p className="sh-legal-footer">
            <ShieldCheck size={13} />
            Your ordering session stays active for <b>5 hours</b> at{' '}
            <span>Shri Hari</span>.
          </p>
        </form>
      </section>
    </div>
  );
}