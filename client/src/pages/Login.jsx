import React, { useState } from 'react';
import { 
  Lock, 
  User, 
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Hexagon
} from 'lucide-react';
import { api } from '../api';

export default function Login({ onLogin }) {
  const [selectedRole, setSelectedRole] = useState('admin');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const accounts = {
    admin: { username: 'admin', password: 'admin123' },
    sales: { username: 'sales', password: 'sales123' }
  };

  const handleSelectRole = (roleKey) => {
    setSelectedRole(roleKey);
    setUsername(accounts[roleKey].username);
    setPassword(accounts[roleKey].password);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const res = await api.login(username, password);
      onLogin(res.user);
    } catch (err) {
      setError(err.message || 'Invalid username or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-wrapper">
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes gradientMove {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes float {
          0% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
          100% { transform: translateY(0px); }
        }
        @keyframes pulseGlow {
          0% { box-shadow: 0 0 20px rgba(59, 130, 246, 0.4); }
          50% { box-shadow: 0 0 40px rgba(59, 130, 246, 0.8); }
          100% { box-shadow: 0 0 20px rgba(59, 130, 246, 0.4); }
        }
        @keyframes slideInUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .login-wrapper {
          display: flex;
          height: 100%;
          min-height: 100%;
          width: 100%;
          overflow: hidden;
          background: #0f172a;
          font-family: 'Inter', sans-serif;
        }
        .login-left {
          flex: 1;
          position: relative;
          display: none;
          background: linear-gradient(-45deg, #0f172a, #1e293b, #0f172a, #020617);
          background-size: 400% 400%;
          animation: gradientMove 15s ease infinite;
        }
        @media (min-width: 900px) {
          .login-left { display: block !important; }
          .login-mobile-brand { display: none !important; }
        }
        @media (max-width: 899px) {
          .login-wrapper {
            flex-direction: column !important;
            height: auto !important;
            min-height: 100vh !important;
            overflow-y: auto !important;
            padding: 24px 16px !important;
            align-items: center !important;
            justify-content: center !important;
          }
          .login-left { display: none !important; }
          .login-mobile-brand { display: block !important; }
          .login-right-panel {
            flex: 1 1 auto !important;
            max-width: 440px !important;
            width: 100% !important;
            padding: 0 !important;
            background: transparent !important;
          }
          .glass-panel {
            padding: 28px 20px !important;
            border-radius: 20px !important;
          }
        }
        @media (max-width: 420px) {
          .glass-panel {
            padding: 22px 14px !important;
            border-radius: 16px !important;
          }
          .role-btn {
            padding: 10px 8px !important;
            font-size: 0.85rem !important;
          }
        }
        .glass-panel {
          background: rgba(255, 255, 255, 0.03);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 24px;
        }
        .input-glass {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: #ffffff;
          transition: all 0.3s ease;
        }
        .input-glass:focus {
          background: rgba(255, 255, 255, 0.1);
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.25);
        }
        .btn-primary {
          background: linear-gradient(135deg, #2563eb, #3b82f6);
          color: white;
          transition: all 0.3s ease;
          position: relative;
          overflow: hidden;
        }
        .btn-primary::after {
          content: '';
          position: absolute;
          top: -50%; left: -50%;
          width: 200%; height: 200%;
          background: linear-gradient(to right, rgba(255,255,255,0) 0%, rgba(255,255,255,0.3) 50%, rgba(255,255,255,0) 100%);
          transform: rotate(30deg) translateY(-50%);
          transition: all 0.5s ease;
          opacity: 0;
        }
        .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 25px rgba(37, 99, 235, 0.4);
        }
        .btn-primary:hover::after {
          opacity: 1;
          left: 100%;
        }
        .role-btn {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: #94a3b8;
          transition: all 0.3s ease;
        }
        .role-btn.active {
          background: rgba(59, 130, 246, 0.15);
          border-color: #3b82f6;
          color: #ffffff;
        }
        .role-btn:hover:not(.active) {
          background: rgba(255, 255, 255, 0.08);
          color: #ffffff;
        }
      `}} />

      {/* Left Panel: Animated Branding */}
      <div className="login-left">
        {/* Animated Background Elements */}
        <div style={{ position: 'absolute', top: '10%', left: '10%', width: '300px', height: '300px', background: '#3b82f6', borderRadius: '50%', filter: 'blur(120px)', opacity: 0.3, animation: 'float 8s infinite' }}></div>
        <div style={{ position: 'absolute', bottom: '10%', right: '10%', width: '400px', height: '400px', background: '#8b5cf6', borderRadius: '50%', filter: 'blur(150px)', opacity: 0.2, animation: 'float 12s infinite reverse' }}></div>
        
        <img 
          src="https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=1600&q=80" 
          alt="Luxury Car"
          style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.4, mixBlendMode: 'overlay' }}
        />
        
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to right, rgba(15, 23, 42, 0.9), transparent)' }}></div>
        
        <div style={{ position: 'absolute', top: '50%', left: '12%', transform: 'translateY(-50%)', maxWidth: '550px', zIndex: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '32px', animation: 'slideInUp 0.8s ease-out' }}>
            <div style={{
              width: '64px', height: '64px', borderRadius: '16px',
              background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              animation: 'pulseGlow 3s infinite'
            }}>
              <Hexagon size={36} color="#fff" />
            </div>
            <h1 style={{ fontSize: '2.8rem', fontWeight: 900, margin: 0, color: '#fff', letterSpacing: '-0.03em' }}>
              Maa Durga <span style={{ color: '#3b82f6' }}>Automobile</span>
            </h1>
          </div>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 400, lineHeight: 1.4, color: '#f8fafc', marginBottom: '24px', animation: 'slideInUp 1s ease-out' }}>
            The Next-Generation Dealership Management Ecosystem.
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '1.15rem', lineHeight: 1.6, animation: 'slideInUp 1.2s ease-out' }}>
            Experience intelligent workflows, real-time analytics, and seamless enterprise operations built for modern showrooms.
          </p>
        </div>
      </div>

      {/* Right Panel: Glassmorphic Login Form */}
      <div className="login-right-panel" style={{
        flex: '0 0 550px',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '40px',
        position: 'relative',
        zIndex: 10,
        background: '#0f172a'
      }}>
        {/* Mobile Brand Banner */}
        <div className="login-mobile-brand" style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{
            width: '56px', height: '56px', borderRadius: '14px',
            background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            marginBottom: '10px',
            boxShadow: '0 8px 24px rgba(59, 130, 246, 0.4)'
          }}>
            <Hexagon size={30} color="#fff" />
          </div>
          <h1 style={{ fontSize: '1.9rem', fontWeight: 900, margin: 0, color: '#fff', letterSpacing: '-0.02em' }}>
            Maa Durga <span style={{ color: '#3b82f6' }}>Automobile</span>
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.88rem', margin: '4px 0 0 0' }}>
            Next-Generation Dealership Management Ecosystem
          </p>
        </div>

        <div className="glass-panel" style={{ padding: '48px 40px', animation: 'slideInUp 0.6s ease-out' }}>
          
          <div style={{ marginBottom: '32px', textAlign: 'center' }}>
            <h2 style={{ fontSize: '2rem', fontWeight: 800, color: '#ffffff', marginBottom: '6px', letterSpacing: '-0.02em' }}>Welcome Back</h2>
            <p style={{ color: '#94a3b8', fontSize: '1rem' }}>Authenticate to access your workspace.</p>
          </div>

          {/* Quick Access Roles */}
          <div style={{ marginBottom: '32px' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: '16px', textAlign: 'center' }}>
              Quick Access Demo Roles
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <button
                type="button"
                className={`role-btn ${selectedRole === 'admin' ? 'active' : ''}`}
                onClick={() => handleSelectRole('admin')}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                  padding: '14px', borderRadius: '12px',
                  fontWeight: 600, cursor: 'pointer'
                }}
              >
                <ShieldCheck size={20} />
                Admin
                {selectedRole === 'admin' && <CheckCircle2 size={16} />}
              </button>
              <button
                type="button"
                className={`role-btn ${selectedRole === 'sales' ? 'active' : ''}`}
                onClick={() => handleSelectRole('sales')}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                  padding: '14px', borderRadius: '12px',
                  fontWeight: 600, cursor: 'pointer'
                }}
              >
                <User size={20} />
                Sales Exec
                {selectedRole === 'sales' && <CheckCircle2 size={16} />}
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {error && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171',
                padding: '14px 16px', borderRadius: '12px', fontSize: '0.9rem',
                display: 'flex', alignItems: 'center', gap: '10px'
              }}>
                <AlertCircle size={20} />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '10px' }}>Username</label>
              <div style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', top: '50%', left: '16px', transform: 'translateY(-50%)', color: '#64748b' }}>
                  <User size={20} />
                </div>
                <input 
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                  className="input-glass"
                  style={{
                    width: '100%', padding: '16px 16px 16px 48px',
                    borderRadius: '12px', fontSize: '1.05rem', outline: 'none'
                  }}
                  placeholder="Enter username"
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '10px' }}>Password</label>
              <div style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', top: '50%', left: '16px', transform: 'translateY(-50%)', color: '#64748b' }}>
                  <Lock size={20} />
                </div>
                <input 
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="input-glass"
                  style={{
                    width: '100%', padding: '16px 16px 16px 48px',
                    borderRadius: '12px', fontSize: '1.05rem', outline: 'none'
                  }}
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary"
              style={{
                marginTop: '12px', padding: '18px', border: 'none', borderRadius: '12px',
                fontSize: '1.1rem', fontWeight: 700, cursor: isSubmitting ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                opacity: isSubmitting ? 0.7 : 1
              }}
            >
              {isSubmitting ? 'Authenticating...' : 'Secure Sign In'}
              {!isSubmitting && <ArrowRight size={20} />}
            </button>
          </form>
        </div>
        
        <div style={{ marginTop: '40px', textAlign: 'center', color: '#64748b', fontSize: '0.85rem' }}>
          &copy; 2026 Maa Durga Automobile — Dealership Management System.
        </div>
      </div>
    </div>
  );
}
