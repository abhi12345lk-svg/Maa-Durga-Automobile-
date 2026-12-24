import React, { useState } from 'react';
import {
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff
} from 'lucide-react';
import { api } from '../api';

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const res = await api.login(username.trim(), password);
      onLogin(res.user, res.token);
    } catch (err) {
      setError(err.message || 'Invalid username or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mda-auth">
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes mdaReveal {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .mda-auth {
          display: grid;
          grid-template-columns: 1.22fr 1fr;
          width: 100%;
          height: 100%;
          min-height: 100vh;
          background: #f7f6f3;
          color: #171716;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          overflow-y: auto;
        }

        /* Left Editorial Brand Surface — Solid Matte Graphite */
        .mda-auth-left {
          background: #141413;
          color: #f4f3ef;
          padding: 40px 48px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          border-right: 1px solid #262523;
          position: relative;
          min-height: 100vh;
          overflow-y: auto;
          box-sizing: border-box;
        }

        .mda-auth-left::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 3px;
          background: #c81e1e;
        }

        .mda-masthead {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }

        .mda-brand-lockup {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .mda-monogram {
          width: 34px;
          height: 34px;
          border-radius: 6px;
          background: #c81e1e;
          color: #ffffff;
          font-family: 'Outfit', 'Inter', sans-serif;
          font-weight: 700;
          font-size: 0.85rem;
          letter-spacing: 0.04em;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .mda-brand-name {
          font-family: 'Outfit', 'Inter', sans-serif;
          font-size: 1rem;
          font-weight: 600;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #ffffff;
        }

        .mda-region-tag {
          font-size: 0.72rem;
          font-weight: 500;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: #8f8d87;
          font-variant-numeric: tabular-nums;
        }

        .mda-editorial-body {
          max-width: 520px;
          animation: mdaReveal 0.4s ease-out both;
        }

        .mda-kicker {
          font-size: 0.74rem;
          font-weight: 600;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #d9463e;
          margin-bottom: 18px;
        }

        .mda-headline {
          font-family: 'Outfit', 'Inter', sans-serif;
          font-size: 2.65rem;
          font-weight: 600;
          line-height: 1.12;
          letter-spacing: -0.03em;
          color: #faf9f6;
          margin: 0 0 18px 0;
        }

        .mda-lead {
          font-size: 0.98rem;
          line-height: 1.65;
          color: #a3a19a;
          margin: 0 0 40px 0;
          max-width: 460px;
        }

        /* Hairline Spec Ledger (Replaces generic boxed cards) */
        .mda-ledger {
          border-top: 1px solid #2a2926;
        }

        .mda-ledger-row {
          display: grid;
          grid-template-columns: 36px 1fr;
          gap: 14px;
          padding: 15px 0;
          border-bottom: 1px solid #2a2926;
          align-items: baseline;
        }

        .mda-ledger-idx {
          font-size: 0.72rem;
          font-weight: 600;
          letter-spacing: 0.08em;
          color: #706e68;
          font-variant-numeric: tabular-nums;
        }

        .mda-ledger-title {
          font-size: 0.9rem;
          font-weight: 600;
          color: #f0efe9;
          margin-bottom: 2px;
        }

        .mda-ledger-desc {
          font-size: 0.81rem;
          color: #8e8c85;
          line-height: 1.45;
        }

        .mda-colophon {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          font-size: 0.76rem;
          color: #706e68;
          padding-top: 20px;
        }

        /* Right Surface — Clean Warm Alabaster, Direct Layout without Box-in-Box */
        .mda-auth-right {
          background: #f7f6f3;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 40px 48px;
          min-height: 100vh;
          overflow-y: auto;
          box-sizing: border-box;
        }

        @media (max-height: 800px) {
          .mda-auth-right {
            padding: 24px 36px;
            justify-content: flex-start;
            gap: 20px;
          }
          .mda-form-sub {
            margin: 0 0 16px 0;
          }
          .mda-right-footer {
            padding-top: 12px;
          }
        }

        .mda-right-top {
          display: flex;
          justify-content: flex-end;
          align-items: center;
          font-size: 0.75rem;
          font-weight: 500;
          color: #7a7872;
          letter-spacing: 0.04em;
        }

        .mda-form-wrap {
          width: 100%;
          max-width: 368px;
          margin: 0 auto;
          animation: mdaReveal 0.45s ease-out both;
        }

        .mda-mobile-brand {
          display: none;
          align-items: center;
          gap: 10px;
          margin-bottom: 32px;
        }

        .mda-form-eyebrow {
          font-size: 0.72rem;
          font-weight: 600;
          letter-spacing: 0.11em;
          text-transform: uppercase;
          color: #c81e1e;
          margin-bottom: 10px;
        }

        .mda-form-title {
          font-family: 'Outfit', 'Inter', sans-serif;
          font-size: 1.85rem;
          font-weight: 600;
          letter-spacing: -0.025em;
          color: #171716;
          margin: 0 0 8px 0;
        }

        .mda-form-sub {
          font-size: 0.9rem;
          color: #63625d;
          margin: 0 0 32px 0;
          line-height: 1.5;
        }

        .mda-field {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }

        .mda-label {
          font-size: 0.8rem;
          font-weight: 600;
          color: #2c2c29;
          letter-spacing: 0.01em;
        }

        .mda-input-wrap {
          position: relative;
        }

        .mda-input {
          width: 100%;
          height: 46px;
          padding: 0 14px;
          border-radius: 8px;
          border: 1px solid #d9d7d0;
          background: #ffffff;
          color: #171716;
          font-size: 0.94rem;
          font-weight: 400;
          outline: none;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }

        .mda-input.has-toggle {
          padding-right: 42px;
        }

        .mda-input::placeholder {
          color: #a19f98;
        }

        .mda-input:hover {
          border-color: #bab7ae;
        }

        .mda-input:focus {
          border-color: #171716;
          box-shadow: 0 0 0 3px rgba(23, 23, 22, 0.08);
        }

        .mda-eye-btn {
          position: absolute;
          top: 50%;
          right: 10px;
          transform: translateY(-50%);
          background: transparent;
          border: none;
          color: #7a7872;
          cursor: pointer;
          padding: 6px;
          display: flex;
          align-items: center;
          border-radius: 6px;
          transition: color 0.15s ease;
        }

        .mda-eye-btn:hover {
          color: #171716;
        }

        .mda-submit {
          width: 100%;
          height: 46px;
          margin-top: 6px;
          border: none;
          border-radius: 8px;
          background: #171716;
          color: #ffffff;
          font-size: 0.92rem;
          font-weight: 600;
          letter-spacing: 0.01em;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: background-color 0.16s ease, transform 0.12s ease;
        }

        .mda-submit:hover:not(:disabled) {
          background: #c81e1e;
        }

        .mda-submit:active:not(:disabled) {
          transform: translateY(1px);
        }

        .mda-submit:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .mda-error {
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 11px 13px;
          border-radius: 8px;
          background: #fef2f2;
          border: 1px solid #f5c2c2;
          color: #991b1b;
          font-size: 0.84rem;
          font-weight: 500;
        }

        .mda-right-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 0.75rem;
          color: #8a8882;
          border-top: 1px solid #e6e4de;
          padding-top: 18px;
        }

        @media (max-width: 959px) {
          .mda-auth {
            grid-template-columns: 1fr;
            height: auto;
            min-height: 100vh;
            overflow-y: auto;
          }
          .mda-auth-left {
            display: none;
          }
          .mda-auth-right {
            min-height: 100vh;
            padding: 28px 22px;
          }
          .mda-right-top {
            display: none;
          }
          .mda-mobile-brand {
            display: flex;
          }
        }

        /* Explicit Dark Theme Support on Login Screen */
        .dark .mda-auth,
        [data-theme='dark'] .mda-auth,
        .dark .mda-auth-right,
        [data-theme='dark'] .mda-auth-right {
          background: #0f172a;
          color: #f8fafc;
        }
        .dark .mda-auth-left,
        [data-theme='dark'] .mda-auth-left {
          background: #090d16;
          border-right-color: #1e293b;
        }
        .dark .mda-right-top,
        .dark .mda-form-sub,
        .dark .mda-right-footer,
        [data-theme='dark'] .mda-right-top,
        [data-theme='dark'] .mda-form-sub,
        [data-theme='dark'] .mda-right-footer {
          color: #94a3b8;
          border-top-color: #1e293b;
        }
        .dark .mda-form-title,
        .dark .mda-label,
        .dark .mda-mobile-brand-name,
        [data-theme='dark'] .mda-form-title,
        [data-theme='dark'] .mda-label,
        [data-theme='dark'] .mda-mobile-brand-name {
          color: #f8fafc !important;
        }
        .dark .mda-input,
        [data-theme='dark'] .mda-input {
          background: #1e293b;
          border-color: #334155;
          color: #f8fafc;
        }
        .dark .mda-input:focus,
        [data-theme='dark'] .mda-input:focus {
          border-color: #ef4444;
          box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.25);
        }
        .dark .mda-submit,
        [data-theme='dark'] .mda-submit {
          background: #c81e1e;
          color: #ffffff;
        }
        .dark .mda-submit:hover:not(:disabled),
        [data-theme='dark'] .mda-submit:hover:not(:disabled) {
          background: #a61717;
        }
      ` }} />

      {/* Left Editorial Column */}
      <section className="mda-auth-left">
        <div className="mda-masthead">
          <div className="mda-brand-lockup">
            <div className="mda-monogram">MD</div>
            <span className="mda-brand-name">Maa Durga Auto</span>
          </div>
          <span className="mda-region-tag">Raipur · CG-22</span>
        </div>

        <div className="mda-editorial-body">
          <div className="mda-kicker">Dealership Management</div>
          <h1 className="mda-headline">
            Showroom &amp; workshop operations, built for clarity.
          </h1>
          <p className="mda-lead">
            Internal administration portal for Maa Durga Auto, Bilaspur Road, Fafadih, Raipur.
            Manage stock, GST invoicing, customer finance, and service bays in one place.
          </p>

          <div className="mda-ledger">
            <div className="mda-ledger-row">
              <span className="mda-ledger-idx">01</span>
              <div>
                <div className="mda-ledger-title">Vehicle Purchases &amp; Inventory</div>
                <div className="mda-ledger-desc">Purchase landed cost, chassis registry, stock tracking, and sales margin.</div>
              </div>
            </div>
            <div className="mda-ledger-row">
              <span className="mda-ledger-idx">02</span>
              <div>
                <div className="mda-ledger-title">Finance, Loans &amp; Central Ledger</div>
                <div className="mda-ledger-desc">Institutional/Showroom finance, EMI schedules, receipts, and cashbook journal.</div>
              </div>
            </div>
            <div className="mda-ledger-row">
              <span className="mda-ledger-idx">03</span>
              <div>
                <div className="mda-ledger-title">Repairs, Spares &amp; RTO Desk</div>
                <div className="mda-ledger-desc">Job cards, auto parts stock deduction, ownership transfers, and RTO compliances.</div>
              </div>
            </div>
          </div>
        </div>

        <div className="mda-colophon">
          <span>Bilaspur Road, Fafadih, Raipur, Chhattisgarh 492009</span>
          <span>Single Admin Portal</span>
        </div>
      </section>

      {/* Right Sign-In Column */}
      <section className="mda-auth-right">
        <div className="mda-right-top">
          <span>Administrator Console</span>
        </div>

        <div className="mda-form-wrap">
          <div className="mda-mobile-brand">
            <div className="mda-monogram">MD</div>
            <div>
              <div className="mda-mobile-brand-name" style={{ fontFamily: 'Outfit, Inter, sans-serif', fontWeight: 700, fontSize: '1rem', letterSpacing: '0.04em', textTransform: 'uppercase', color: '#171716' }}>
                Maa Durga Auto
              </div>
              <div style={{ fontSize: '0.74rem', color: '#7a7872' }}>Raipur, Chhattisgarh</div>
            </div>
          </div>

          <div className="mda-form-eyebrow">Owner Master Console</div>
          <h2 className="mda-form-title">Maa Durga Automobile</h2>
          <p className="mda-form-sub">
            Single Admin Control Center · Raipur &amp; Dhamtari (C.G.)
          </p>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {error && (
              <div className="mda-error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            <div className="mda-field">
              <label htmlFor="mda-username" className="mda-label">Admin Username</label>
              <div className="mda-input-wrap">
                <input
                  id="mda-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                  className="mda-input"
                  placeholder="admin"
                />
              </div>
            </div>

            <div className="mda-field">
              <label htmlFor="mda-password" className="mda-label">Master Password</label>
              <div className="mda-input-wrap">
                <input
                  id="mda-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoFocus
                  autoComplete="current-password"
                  className="mda-input has-toggle"
                  placeholder="Enter password (e.g. admin123)"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="mda-eye-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mda-submit"
            >
              <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
              {!isSubmitting && <ArrowRight size={16} />}
            </button>
          </form>
        </div>

        <div className="mda-right-footer">
          <span>&copy; {new Date().getFullYear()} Maa Durga Auto</span>
          <span>Raipur, Chhattisgarh</span>
        </div>
      </section>
    </div>
  );
}
