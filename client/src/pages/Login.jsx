import React, { useState } from 'react';
import {
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  User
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
      setError(err.message || 'Invalid username or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{
      minHeight: '100%',
      height: '100%',
      width: '100%',
      background: '#f8fafc',
      color: '#0f172a',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '32px 20px',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      overflowY: 'auto'
    }}>
      {/* Top Bar */}
      <div style={{
        width: '100%',
        maxWidth: '1080px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: '0.82rem',
        color: '#64748b'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '32px',
            height: '32px',
            borderRadius: '7px',
            background: '#dc2626',
            color: '#ffffff',
            fontFamily: "'Outfit', 'Inter', sans-serif",
            fontWeight: 700,
            fontSize: '0.8rem',
            letterSpacing: '0.03em',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            MD
          </div>
          <span style={{ fontFamily: "'Outfit', 'Inter', sans-serif", fontWeight: 700, fontSize: '0.96rem', color: '#0f172a' }}>
            Maa Durga Auto
          </span>
        </div>
        <span style={{ fontWeight: 500 }}>Raipur, Chhattisgarh · CG-22</span>
      </div>

      {/* Centered Clean Light-Mode Login Card */}
      <div style={{
        width: '100%',
        maxWidth: '420px',
        margin: '32px auto'
      }}>
        <div style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '14px',
          padding: '36px 32px',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)'
        }}>
          {/* Header */}
          <div style={{ marginBottom: '26px' }}>
            <div style={{
              display: 'inline-block',
              fontSize: '0.72rem',
              fontWeight: 600,
              color: '#dc2626',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              padding: '3px 10px',
              borderRadius: '999px',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              marginBottom: '12px'
            }}>
              Admin Panel
            </div>
            <h1 style={{
              fontFamily: "'Outfit', 'Inter', sans-serif",
              fontSize: '1.6rem',
              fontWeight: 700,
              color: '#0f172a',
              letterSpacing: '-0.02em',
              margin: '0 0 6px 0'
            }}>
              Sign in to Maa Durga Auto
            </h1>
            <p style={{ fontSize: '0.88rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
              Dealership, billing &amp; workshop management — Raipur (C.G.)
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {error && (
              <div role="alert" style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '8px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#b91c1c',
                fontSize: '0.84rem',
                fontWeight: 500
              }}>
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="mda-username" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                Admin Username
              </label>
              <div style={{ position: 'relative' }}>
                <User size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  id="mda-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                  autoFocus
                  placeholder="Enter username"
                  style={{
                    width: '100%',
                    height: '44px',
                    padding: '0 14px 0 38px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#0f172a',
                    fontSize: '0.92rem',
                    outline: 'none'
                  }}
                  onFocus={(e) => { e.target.style.borderColor = '#dc2626'; e.target.style.boxShadow = '0 0 0 3px rgba(220,38,38,0.1)'; }}
                  onBlur={(e) => { e.target.style.borderColor = '#cbd5e1'; e.target.style.boxShadow = 'none'; }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="mda-password" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  id="mda-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Enter password"
                  style={{
                    width: '100%',
                    height: '44px',
                    padding: '0 40px 0 38px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#0f172a',
                    fontSize: '0.92rem',
                    outline: 'none'
                  }}
                  onFocus={(e) => { e.target.style.borderColor = '#dc2626'; e.target.style.boxShadow = '0 0 0 3px rgba(220,38,38,0.1)'; }}
                  onBlur={(e) => { e.target.style.borderColor = '#cbd5e1'; e.target.style.boxShadow = 'none'; }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: '#64748b',
                    cursor: 'pointer',
                    padding: '6px',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                width: '100%',
                height: '44px',
                marginTop: '6px',
                border: 'none',
                borderRadius: '8px',
                background: '#dc2626',
                color: '#ffffff',
                fontSize: '0.92rem',
                fontWeight: 600,
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                opacity: isSubmitting ? 0.7 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                transition: 'background-color 0.15s ease'
              }}
              onMouseEnter={(e) => { if (!isSubmitting) e.currentTarget.style.background = '#b91c1c'; }}
              onMouseLeave={(e) => { if (!isSubmitting) e.currentTarget.style.background = '#dc2626'; }}
            >
              <span>{isSubmitting ? 'Signing in...' : 'Sign In'}</span>
              {!isSubmitting && <ArrowRight size={16} />}
            </button>
          </form>
        </div>
      </div>

      {/* Simple Footer */}
      <div style={{
        width: '100%',
        maxWidth: '1080px',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '8px',
        fontSize: '0.78rem',
        color: '#94a3b8',
        borderTop: '1px solid #e2e8f0',
        paddingTop: '16px'
      }}>
        <span>Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009</span>
        <span>&copy; {new Date().getFullYear()} Maa Durga Auto</span>
      </div>
    </div>
  );
}
