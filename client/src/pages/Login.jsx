import React, { useState } from 'react';
import {
  Lock,
  User,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Eye,
  EyeOff,
  MapPin,
  Gauge,
  Wrench,
  FileSpreadsheet,
  Bike
} from 'lucide-react';
import { api } from '../api';

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('');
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
      onLogin(res.user);
    } catch (err) {
      setError(err.message || 'Invalid admin username or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mda-login-root">
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes mdaFadeUp {
          from { opacity: 0; transform: translateY(18px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes mdaGlowPulse {
          0%, 100% { opacity: 0.45; transform: scale(1); }
          50% { opacity: 0.7; transform: scale(1.06); }
        }
        .mda-login-root {
          display: flex;
          width: 100%;
          height: 100%;
          min-height: 100%;
          background: #0c0f14;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          overflow: hidden;
        }
        /* Left Showroom Showcase */
        .mda-hero {
          position: relative;
          flex: 1.15;
          display: none;
          flex-direction: column;
          justify-content: space-between;
          padding: 44px 52px;
          background: radial-gradient(circle at 18% 18%, #2a0d12 0%, #111318 46%, #090b0f 100%);
          color: #f8fafc;
          overflow: hidden;
        }
        .mda-hero-grid {
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
          background-size: 44px 44px;
          pointer-events: none;
        }
        .mda-hero-orb-red {
          position: absolute;
          top: -90px;
          right: -90px;
          width: 420px;
          height: 420px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(220, 38, 38, 0.36) 0%, rgba(220, 38, 38, 0) 70%);
          animation: mdaGlowPulse 7s ease-in-out infinite;
          pointer-events: none;
        }
        .mda-hero-orb-amber {
          position: absolute;
          bottom: -110px;
          left: -80px;
          width: 380px;
          height: 380px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(245, 158, 11, 0.2) 0%, rgba(245, 158, 11, 0) 70%);
          animation: mdaGlowPulse 9s ease-in-out infinite reverse;
          pointer-events: none;
        }
        .mda-hero-stripe {
          position: absolute;
          top: 0;
          right: 0;
          width: 4px;
          height: 100%;
          background: linear-gradient(180deg, #ef4444 0%, #f59e0b 50%, #b91c1c 100%);
        }
        .mda-feature-card {
          display: flex;
          align-items: flex-start;
          gap: 14px;
          padding: 15px 18px;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(8px);
          transition: border-color 0.2s ease, background 0.2s ease;
        }
        .mda-feature-card:hover {
          background: rgba(255, 255, 255, 0.065);
          border-color: rgba(239, 68, 68, 0.38);
        }
        /* Right Executive Admin Login Panel */
        .mda-form-side {
          flex: 0.92;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          padding: 36px 32px;
          background: linear-gradient(160deg, #f8fafc 0%, #f1f5f9 100%);
          position: relative;
        }
        .mda-card {
          width: 100%;
          max-width: 430px;
          background: #ffffff;
          border-radius: 22px;
          padding: 40px 36px;
          border: 1px solid #e2e8f0;
          box-shadow:
            0 20px 45px -15px rgba(15, 23, 42, 0.12),
            0 4px 12px -2px rgba(15, 23, 42, 0.04);
          animation: mdaFadeUp 0.55s ease-out;
        }
        .mda-input {
          width: 100%;
          padding: 13px 44px 13px 44px;
          border-radius: 12px;
          border: 1.5px solid #e2e8f0;
          background: #f8fafc;
          color: #0f172a;
          font-size: 0.96rem;
          font-weight: 500;
          outline: none;
          transition: all 0.2s ease;
        }
        .mda-input::placeholder {
          color: #94a3b8;
          font-weight: 400;
        }
        .mda-input:focus {
          background: #ffffff;
          border-color: #dc2626;
          box-shadow: 0 0 0 4px rgba(220, 38, 38, 0.12);
        }
        .mda-submit-btn {
          width: 100%;
          padding: 14px 20px;
          border: none;
          border-radius: 12px;
          background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%);
          color: #ffffff;
          font-size: 1rem;
          font-weight: 700;
          letter-spacing: 0.01em;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          box-shadow: 0 10px 22px -6px rgba(220, 38, 38, 0.45);
          transition: transform 0.18s ease, box-shadow 0.18s ease, opacity 0.18s ease;
        }
        .mda-submit-btn:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 14px 28px -6px rgba(185, 28, 28, 0.55);
        }
        .mda-submit-btn:active:not(:disabled) {
          transform: translateY(0);
        }
        .mda-submit-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
        .mda-mobile-header {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          margin-bottom: 22px;
        }
        @media (min-width: 960px) {
          .mda-hero { display: flex; }
          .mda-mobile-header { display: none; }
        }
        @media (max-width: 959px) {
          .mda-login-root {
            overflow-y: auto;
            min-height: 100vh;
            height: auto;
          }
          .mda-form-side {
            flex: 1;
            min-height: 100vh;
            padding: 24px 16px;
            background: radial-gradient(circle at top, #1e1014 0%, #0f172a 60%);
          }
          .mda-card {
            padding: 28px 22px;
          }
        }
      ` }} />

      {/* Left Panel: Maa Durga Auto Raipur Brand Showcase */}
      <div className="mda-hero">
        <div className="mda-hero-grid" />
        <div className="mda-hero-orb-red" />
        <div className="mda-hero-orb-amber" />
        <div className="mda-hero-stripe" />

        {/* Top Brand Row */}
        <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{
              width: '50px',
              height: '50px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)',
              border: '1px solid rgba(251, 191, 36, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 10px 28px rgba(220, 38, 38, 0.42)'
            }}>
              <Bike size={26} color="#fff" strokeWidth={2.2} />
            </div>
            <div>
              <div style={{ fontFamily: 'Outfit, Inter, sans-serif', fontSize: '1.35rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#ffffff', lineHeight: 1.1 }}>
                MAA DURGA <span style={{ color: '#f87171' }}>AUTO</span>
              </div>
              <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#fbbf24', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '3px' }}>
                Raipur • Chhattisgarh
              </div>
            </div>
          </div>

          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '7px 14px',
            borderRadius: '999px',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            fontSize: '0.76rem',
            fontWeight: 600,
            color: '#e2e8f0'
          }}>
            <MapPin size={14} color="#f87171" />
            Fafadih, Bilaspur Road • CG-22
          </div>
        </div>

        {/* Center Hero Headline & Capabilities */}
        <div style={{ position: 'relative', zIndex: 2, maxWidth: '560px', animation: 'mdaFadeUp 0.65s ease-out' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 13px',
            borderRadius: '8px',
            background: 'rgba(220, 38, 38, 0.14)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#fca5a5',
            fontSize: '0.76rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            marginBottom: '20px'
          }}>
            <ShieldCheck size={14} />
            Dedicated Dealership Admin Portal
          </div>

          <h1 style={{
            fontFamily: 'Outfit, Inter, sans-serif',
            fontSize: '2.75rem',
            fontWeight: 800,
            lineHeight: 1.14,
            letterSpacing: '-0.03em',
            color: '#ffffff',
            margin: '0 0 16px 0'
          }}>
            Complete Showroom &amp; Workshop Control for{' '}
            <span style={{
              background: 'linear-gradient(90deg, #f87171 0%, #fbbf24 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>
              Maa Durga Auto
            </span>
          </h1>

          <p style={{ color: '#94a3b8', fontSize: '1.02rem', lineHeight: 1.65, margin: '0 0 28px 0' }}>
            Manage vehicle inventory, customer bookings, GST invoices, paper finance, spare parts, and service workshop operations from one unified Raipur admin dashboard.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
            <div className="mda-feature-card">
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.16)', color: '#f87171', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Gauge size={19} />
              </div>
              <div>
                <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#f8fafc', marginBottom: '2px' }}>
                  Showroom Stock, Sales &amp; Chassis Tracking
                </div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.45 }}>
                  Live two-wheeler &amp; vehicle stock registry, walk-in leads, quotations, and RTO delivery records.
                </div>
              </div>
            </div>

            <div className="mda-feature-card">
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.16)', color: '#fbbf24', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <FileSpreadsheet size={19} />
              </div>
              <div>
                <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#f8fafc', marginBottom: '2px' }}>
                  GST Tax Invoicing, Finance &amp; Collections
                </div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.45 }}>
                  Chhattisgarh GST (State Code 22) billing, EMI &amp; paper finance tracking, receipts, and P&amp;L statements.
                </div>
              </div>
            </div>

            <div className="mda-feature-card">
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Wrench size={19} />
              </div>
              <div>
                <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#f8fafc', marginBottom: '2px' }}>
                  Service Workshop &amp; Genuine Spare Parts
                </div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.45 }}>
                  Bay job cards, maintenance billing, OEM spare parts stock, vendor purchase orders, and staff payroll.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Showroom Address Bar */}
        <div style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: '20px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          fontSize: '0.8rem',
          color: '#64748b'
        }}>
          <span>Maa Durga Auto — Bilaspur Road, Fafadih, Raipur (C.G.) 492009</span>
          <span style={{ color: '#94a3b8', fontWeight: 600 }}>Single Admin Edition</span>
        </div>
      </div>

      {/* Right Panel: Clean Single Admin Login Card */}
      <div className="mda-form-side">
        {/* Mobile Brand Header */}
        <div className="mda-mobile-header">
          <div style={{
            width: '54px',
            height: '54px',
            borderRadius: '15px',
            background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)',
            border: '1px solid rgba(251, 191, 36, 0.45)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '12px',
            boxShadow: '0 10px 24px rgba(220, 38, 38, 0.4)'
          }}>
            <Bike size={28} color="#fff" />
          </div>
          <h1 style={{ fontFamily: 'Outfit, Inter, sans-serif', fontSize: '1.7rem', fontWeight: 800, margin: 0, color: '#ffffff', letterSpacing: '-0.02em' }}>
            MAA DURGA <span style={{ color: '#f87171' }}>AUTO</span>
          </h1>
          <p style={{ color: '#cbd5e1', fontSize: '0.82rem', margin: '4px 0 0 0', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <MapPin size={13} color="#fbbf24" /> Raipur, Chhattisgarh
          </p>
        </div>

        <div className="mda-card">
          {/* Admin-Only Identity Header */}
          <div style={{ marginBottom: '28px' }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '5px 12px',
              borderRadius: '999px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#b91c1c',
              fontSize: '0.73rem',
              fontWeight: 700,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              marginBottom: '14px'
            }}>
              <ShieldCheck size={14} />
              Admin Panel Only
            </div>

            <h2 style={{
              fontFamily: 'Outfit, Inter, sans-serif',
              fontSize: '1.75rem',
              fontWeight: 800,
              color: '#0f172a',
              margin: '0 0 6px 0',
              letterSpacing: '-0.02em'
            }}>
              Administrator Sign In
            </h2>
            <p style={{ color: '#64748b', fontSize: '0.92rem', margin: 0, lineHeight: 1.5 }}>
              Sign in with your admin credentials to access <strong>Maa Durga Auto</strong>, Raipur.
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {error && (
              <div style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#b91c1c',
                padding: '12px 14px',
                borderRadius: '11px',
                fontSize: '0.87rem',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, color: '#334155', marginBottom: '7px' }}>
                Admin Username
              </label>
              <div style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', top: '50%', left: '14px', transform: 'translateY(-50%)', color: '#94a3b8', display: 'flex' }}>
                  <User size={18} />
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                  autoFocus
                  className="mda-input"
                  placeholder="Enter admin username"
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, color: '#334155', marginBottom: '7px' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', top: '50%', left: '14px', transform: 'translateY(-50%)', color: '#94a3b8', display: 'flex' }}>
                  <Lock size={18} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="mda-input"
                  placeholder="Enter admin password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    top: '50%',
                    right: '12px',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: '#64748b',
                    cursor: 'pointer',
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mda-submit-btn"
              style={{ marginTop: '6px' }}
            >
              <span>{isSubmitting ? 'Signing In...' : 'Sign In to Admin Panel'}</span>
              {!isSubmitting && <ArrowRight size={18} />}
            </button>
          </form>

          {/* Subtle Security Footer inside card */}
          <div style={{
            marginTop: '24px',
            paddingTop: '18px',
            borderTop: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.76rem',
            color: '#94a3b8'
          }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#16a34a' }} />
              Cloud DB Connected
            </span>
            <span>Authorized Admin Access</span>
          </div>
        </div>

        <div style={{ marginTop: '22px', textAlign: 'center', color: '#64748b', fontSize: '0.8rem', fontWeight: 500 }}>
          &copy; {new Date().getFullYear()} Maa Durga Auto, Raipur (Chhattisgarh). All Rights Reserved.
        </div>
      </div>
    </div>
  );
}
