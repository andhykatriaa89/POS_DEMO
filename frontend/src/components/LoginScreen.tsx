import React, { useState } from 'react';
import { Lock, User, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { LoginByPassword } from '../apiClient';
import { Employee } from '../types';
import logoUrl from '../assets/logo.png';
import { isWails } from '../lib/platform';

interface LoginScreenProps {
  onLogin: (employee: Employee) => void;
}

const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [staffId, setStaffId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const desktop = isWails();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffId || !password) {
      setError('Masukkan Staff ID dan Password');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const emp = await LoginByPassword(staffId, password);
      onLogin(emp);
    } catch (e: any) {
      setError(e.toString().includes('Password salah') ? 'Password salah' : 'Staff ID tidak ditemukan');
    } finally {
      setLoading(false);
    }
  };

  // ========================================================
  // DESKTOP / EXE VERSION — TIDAK BOLEH DIUBAH SAMA SEKALI
  // ========================================================
  if (desktop) {
    return (
      <div className="h-screen w-screen bg-gradient-to-br from-slate-900 via-slate-800 to-neutral-900 flex items-center justify-center relative overflow-hidden font-sans">
        {/* Background decoration */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-brand-500/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-brand-600/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand-500/5 rounded-full blur-3xl" />
        </div>

        <div className="relative z-10 w-full max-w-md px-6">
          {/* Logo & Title */}
          <div className="flex flex-col items-center gap-6 mb-12 animate-in fade-in slide-in-from-top-4 duration-700">
            <div className="w-24 h-24 rounded-3xl overflow-hidden shadow-2xl shadow-brand-500/30 hover:scale-105 transition-transform cursor-pointer">
              <img src={logoUrl} alt="PK POS Logo" className="w-full h-full object-cover" />
            </div>
            <div className="text-center">
              <h1 className="text-5xl font-black text-white tracking-tighter">
                PK <span className="text-brand-500">POS</span>
              </h1>
              <p className="text-brand-400 mt-3 text-sm font-medium uppercase tracking-[0.2em]">Pempek Kapten</p>
            </div>
          </div>

          {/* Login Form */}
          <form 
            onSubmit={handleSubmit}
            className="bg-white/5 backdrop-blur-xl border border-white/10 p-10 rounded-[2.5rem] shadow-2xl space-y-6 animate-in fade-in zoom-in-95 duration-500"
          >
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-white">Selamat Datang</h2>
              <p className="text-white/40 text-sm">Masuk dengan akun staf Anda</p>
            </div>

            <div className="space-y-4">
              {/* Staff ID Input */}
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-brand-500 transition-colors">
                  <User size={20} />
                </div>
                <input
                  type="text"
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  placeholder="Username"
                  autoComplete="username"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-white/20 outline-none focus:border-brand-500/50 focus:ring-4 focus:ring-brand-500/10 transition-all"
                  disabled={loading}
                />
              </div>

              {/* Password Input */}
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-brand-500 transition-colors">
                  <Lock size={20} />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete="current-password"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-12 text-white placeholder:text-white/20 outline-none focus:border-brand-500/50 focus:ring-4 focus:ring-brand-500/10 transition-all [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white/20 hover:text-white/60 transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-xs font-bold text-center animate-shake">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand-600 hover:bg-brand-500 text-white font-black py-4 rounded-2xl shadow-xl shadow-brand-500/20 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-3 group"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  MASUK SEKARANG
                  <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          <p className="text-center mt-8 text-white/20 text-xs font-medium uppercase tracking-widest">
            Version 1.0.0 &copy; 2026 Pempek Kapten
          </p>
        </div>
      </div>
    );
  }

  // ========================================================
  // ANDROID / TABLET / CAPACITOR VERSION
  // Menggunakan inline styles agar kompatibel dengan WebView
  // ========================================================
  return (
    <div style={{
      minHeight: '100vh',
      width: '100%',
      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #171717 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'Inter, system-ui, sans-serif',
      padding: '24px',
      boxSizing: 'border-box',
      overflow: 'auto',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '420px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}>
        {/* Logo — dibatasi ukurannya agar tidak raksasa */}
        <div style={{
          width: '80px',
          height: '80px',
          borderRadius: '20px',
          overflow: 'hidden',
          boxShadow: '0 20px 40px rgba(204, 143, 42, 0.2)',
          marginBottom: '16px',
          flexShrink: 0,
        }}>
          <img
            src={logoUrl}
            alt="PK POS Logo"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </div>

        {/* Brand Text */}
        <h1 style={{
          fontSize: '36px',
          fontWeight: 900,
          color: '#ffffff',
          letterSpacing: '-0.03em',
          margin: '0 0 4px 0',
          textAlign: 'center',
        }}>
          PK <span style={{ color: '#cc8f2a' }}>POS</span>
        </h1>
        <p style={{
          color: '#cc8f2a',
          fontSize: '11px',
          fontWeight: 500,
          textTransform: 'uppercase',
          letterSpacing: '0.2em',
          margin: '0 0 32px 0',
        }}>
          Pempek Kapten
        </p>

        {/* Login Form */}
        <form
          onSubmit={handleSubmit}
          style={{
            width: '100%',
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '24px',
            padding: '32px 28px',
            boxSizing: 'border-box',
          }}
        >
          <h2 style={{
            fontSize: '22px',
            fontWeight: 700,
            color: '#ffffff',
            margin: '0 0 4px 0',
          }}>Selamat Datang</h2>
          <p style={{
            color: 'rgba(255,255,255,0.4)',
            fontSize: '13px',
            margin: '0 0 24px 0',
          }}>Masuk dengan akun staf Anda</p>

          {/* Username */}
          <div style={{ position: 'relative', marginBottom: '14px' }}>
            <div style={{
              position: 'absolute',
              left: '16px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'rgba(255,255,255,0.2)',
              display: 'flex',
            }}>
              <User size={20} />
            </div>
            <input
              type="text"
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              placeholder="Username"
              autoComplete="username"
              disabled={loading}
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '16px',
                padding: '16px 16px 16px 48px',
                color: '#ffffff',
                fontSize: '15px',
                outline: 'none',
                boxSizing: 'border-box',
                WebkitAppearance: 'none',
              }}
            />
          </div>

          {/* Password */}
          <div style={{ position: 'relative', marginBottom: '20px' }}>
            <div style={{
              position: 'absolute',
              left: '16px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'rgba(255,255,255,0.2)',
              display: 'flex',
            }}>
              <Lock size={20} />
            </div>
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete="current-password"
              disabled={loading}
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '16px',
                padding: '16px 48px 16px 48px',
                color: '#ffffff',
                fontSize: '15px',
                outline: 'none',
                boxSizing: 'border-box',
                WebkitAppearance: 'none',
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              tabIndex={-1}
              style={{
                position: 'absolute',
                right: '16px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'rgba(255,255,255,0.2)',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
              }}
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          {/* Error */}
          {error && (
            <div style={{
              background: 'rgba(239,68,68,0.1)',
              border: '1px solid rgba(239,68,68,0.2)',
              color: '#f87171',
              padding: '14px',
              borderRadius: '12px',
              fontSize: '12px',
              fontWeight: 700,
              textAlign: 'center',
              marginBottom: '16px',
            }}>
              {error}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              background: '#b17020',
              color: '#ffffff',
              fontWeight: 900,
              fontSize: '14px',
              padding: '16px',
              borderRadius: '16px',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              boxShadow: '0 10px 30px rgba(204,143,42,0.2)',
              opacity: loading ? 0.5 : 1,
              letterSpacing: '0.05em',
            }}
          >
            {loading ? (
              <div style={{
                width: '20px',
                height: '20px',
                border: '2px solid rgba(255,255,255,0.3)',
                borderTopColor: '#ffffff',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
              }} />
            ) : (
              <>
                MASUK SEKARANG
                <ArrowRight size={20} />
              </>
            )}
          </button>
        </form>

        <p style={{
          textAlign: 'center',
          marginTop: '24px',
          color: 'rgba(255,255,255,0.15)',
          fontSize: '10px',
          fontWeight: 500,
          textTransform: 'uppercase',
          letterSpacing: '0.15em',
        }}>
          Version 1.0.0 &copy; 2026 Pempek Kapten
        </p>
      </div>
    </div>
  );
};

export default LoginScreen;
