import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Utensils } from 'lucide-react';
import './PageLoader.scss';

export default function PageLoader() {
  const location = useLocation();
  const [rendered, setRendered] = useState(true);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    setRendered(true);
    setFadingOut(false);

    // Start smooth fade-out before unmounting
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 650);

    // Unmount cleanly after fade-out transition completes
    const unmountTimer = window.setTimeout(() => {
      setRendered(false);
    }, 980);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(unmountTimer);
    };
  }, [location.key]);

  if (!rendered) return null;

  return (
    <div
      className={`global-page-loader ${
        fadingOut ? 'is-fading-out' : 'is-fading-in'
      }`}
      role="status"
      aria-live="polite"
      aria-label="Loading page"
    >
      {/* Top Blinkit Golden-Amber Progress Bar */}
      <div className="loader-top-bar" aria-hidden="true">
        <span />
      </div>

      <div className="page-loader-content">
        {/* Pulsing Brand Mark */}
        <div className="loader-brand-stage">
          <span className="loader-pulse-ring" aria-hidden="true" />
          <div className="loader-brand-badge">
            <Utensils size={22} strokeWidth={2.4} />
          </div>
        </div>

        <strong className="loader-brand-title">SHRI HARI</strong>

        {/* Bouncing Emerald Dots */}
        <div className="page-loader-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <p>Preparing fresh flavours...</p>
      </div>
    </div>
  );
}