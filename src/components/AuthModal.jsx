import React, { useState } from 'react';
import { 
  X, 
  LogIn, 
  LogOut,
  UserPlus, 
  Mail, 
  Lock, 
  User, 
  ShieldCheck, 
  AlertCircle,
  Check,
  Eye,
  EyeOff
} from 'lucide-react';
import { 
  auth, 
  googleProvider, 
  signInWithPopup, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  updateProfile 
} from '../firebase';
import { playTingSound, playClickSound } from '../utils/audioSynth';
import LiquidGlassCanvas from './LiquidGlassCanvas';

const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'fake.com',
  'asdf.com',
  'qwerty.com',
  'abc.com',
  'xyz.com',
  'mailinator.com',
  'tempmail.com',
  'throwaway.email',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
]);

function validateEmailAddress(raw) {
  const trimmed = (raw || '').trim().toLowerCase();
  if (!trimmed) return { valid: false, message: 'Please enter your email address.' };
  if (!STRICT_EMAIL_REGEX.test(trimmed)) {
    return { valid: false, message: 'Please enter a valid email address (e.g. name@gmail.com).' };
  }
  const domain = trimmed.split('@')[1] || '';
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) {
    return { valid: false, message: 'Please use a real, personal email address.' };
  }
  return { valid: true, message: '' };
}

export default function AuthModal({
  isOpen,
  onClose,
  user = null,
  onLogout,
  onUserLogin,
  onOpenCoffeeModal,
  backdropImage = '/assets/images/ghazals_bg.png'
}) {
  const [tab, setTab] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(0);

  if (!isOpen) return null;

  const emailCheck = validateEmailAddress(email);
  const passwordRules = [
    { id: 'letter', label: 'At least ', bold: 'one letter', met: /[a-zA-Z]/.test(password) },
    { id: 'upper', label: 'At least ', bold: 'one capital letter', met: /[A-Z]/.test(password) },
    { id: 'number', label: 'At least ', bold: 'one number', met: /[0-9]/.test(password) },
    { id: 'length', label: 'Be at least ', bold: '8 characters', met: password.length >= 8 },
  ];
  const allPasswordRulesMet = passwordRules.every((r) => r.met);
  const showPasswordChecklist = passwordFocused && !allPasswordRulesMet;

  const handleLoginSuccess = (user) => {
    setFailedAttempts(0);
    setLockoutUntil(0);
    playTingSound();
    onUserLogin(user);
    onClose();
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      if (auth && googleProvider) {
        const result = await signInWithPopup(auth, googleProvider);
        handleLoginSuccess(result.user);
      } else {
        throw new Error('Firebase Auth is not initialized');
      }
    } catch (err) {
      console.error("Google Sign-In Error:", err);
      if (err.code === 'auth/popup-closed-by-user') {
        setError('Sign-in cancelled. Please try again.');
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('Google Sign-In is not yet enabled in your Firebase Console (Authentication → Sign-in method → Enable Google).');
      } else if (err.code === 'auth/unauthorized-domain') {
        setError('Domain not authorized. Please add localhost in Firebase Console → Authentication → Settings → Authorized domains.');
      } else {
        setError(err.message || 'Google sign-in encountered an issue.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setError('');
    setEmailTouched(true);

    const trimmedEmail = email.trim();
    const check = validateEmailAddress(trimmedEmail);
    if (!check.valid) {
      setError(check.message);
      return;
    }

    if (tab === 'signup' && !allPasswordRulesMet) {
      setPasswordFocused(true);
      setError('Please make sure your password meets all requirements below.');
      return;
    }

    // Rate limiting: enforce cooldown if locked out after repeated failed attempts
    if (Date.now() < lockoutUntil) {
      const remainingSec = Math.ceil((lockoutUntil - Date.now()) / 1000);
      setError(`Too many failed login attempts. Please wait ${remainingSec}s before trying again.`);
      return;
    }

    setLoading(true);

    try {
      if (tab === 'login') {
        const res = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        handleLoginSuccess(res.user);
      } else {
        const res = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        if (displayName && res.user) {
          await updateProfile(res.user, { displayName });
        }
        handleLoginSuccess({ ...res.user, displayName: displayName || trimmedEmail.split('@')[0] });
      }
    } catch (err) {
      console.error("Email auth error:", err);

      // Increment failed attempt counter on credential failure
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found') {
        const nextCount = failedAttempts + 1;
        setFailedAttempts(nextCount);
        if (nextCount >= 5) {
          const lockTime = Date.now() + 60 * 1000; // 60s lockout
          setLockoutUntil(lockTime);
          setError('Too many failed attempts. Login locked for 60 seconds.');
          return;
        }
      }

      if (err.code === 'auth/email-already-in-use') {
        setError('This email already has an account (via Google Sign-In or an existing Musicly password). Use "Continue with Google" or log in with your password.');
      } else if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found') {
        setError('No matching Musicly password found for this email. If you signed in with Google before or are new here, switch to Create Account.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password must be at least 8 characters and meet all requirements.');
      } else {
        setError(err.message || 'Authentication error.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay auth-liquid-modal-overlay" onClick={onClose}>
      <div 
        className="glass-modal-panel auth-panel auth-liquid-glass-box" 
        onClick={(e) => e.stopPropagation()}
      >
        {/* Real-time WebGL Apple Liquid Glass Refraction Canvas (liquid-glass-js) */}
        <LiquidGlassCanvas 
          backdropImage={backdropImage}
          borderRadius={36}
          tintOpacity={0.24}
          blurRadius={6.0}
          edgeIntensity={0.038}
          rimIntensity={0.065}
          cornerBoost={0.035}
          warp={true}
        />

        {/* Specular Liquid Caustic Bezel & Glare */}
        <div className="liquid-glass-specular-glare" aria-hidden="true" />
        <div className="liquid-glass-border-rim" aria-hidden="true" />

        <div className="liquid-glass-content-wrap">
          <div className="modal-header">
            <div className="modal-title-group">
              <ShieldCheck className="panel-title-icon" size={24} style={{ color: '#ffb703' }} />
              <div>
                <h3>Musicly Account</h3>
                <p>Sign in to sync your playlists, favorites & themes</p>
              </div>
            </div>
            <button id="btn-close-auth" className="drawer-close-btn liquid-glass-close-btn" onClick={onClose}>
              <X size={18} />
            </button>
          </div>

          {user && !user.isAnonymous && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '10px 14px',
                marginBottom: '14px',
                borderRadius: '16px',
                background: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.22)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                  />
                ) : (
                  <User size={20} style={{ color: '#ffb703', flexShrink: 0 }} />
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {user.displayName || user.email || 'Signed In'}
                  </div>
                  {user.email && (
                    <div style={{ fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.72)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {user.email}
                    </div>
                  )}
                </div>
              </div>
              <button
                id="btn-auth-logout"
                type="button"
                onClick={async () => {
                  playClickSound('normal');
                  if (onLogout) await onLogout();
                  onClose();
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 13px',
                  borderRadius: '999px',
                  background: 'rgba(239, 68, 68, 0.22)',
                  border: '1px solid rgba(248, 113, 113, 0.5)',
                  color: '#fecaca',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  flexShrink: 0
                }}
                title="Sign out of your Musicly account"
              >
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          )}

          {/* Tab Switcher */}
          <div className="auth-tab-switch liquid-glass-pill-container">
            <button 
              className={`auth-tab liquid-glass-pill-tab ${tab === 'login' ? 'active' : ''}`}
              onClick={() => { playClickSound('normal'); setTab('login'); setError(''); }}
            >
              <LogIn size={15} /> Log In
            </button>
            <button 
              className={`auth-tab liquid-glass-pill-tab ${tab === 'signup' ? 'active' : ''}`}
              onClick={() => { playClickSound('normal'); setTab('signup'); setError(''); }}
            >
              <UserPlus size={15} /> Create Account
            </button>
          </div>

          {error && (
            <div className="auth-error-banner" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
              {tab === 'login' && /No matching Musicly password/i.test(error) && (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound('normal');
                    setTab('signup');
                    setError('');
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: '0 0 0 24px',
                    color: '#ffb703',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  Create Account with this email →
                </button>
              )}
            </div>
          )}

          {/* Google Sign-in Primary Button */}
          <div className="google-auth-section">
            <button 
              id="btn-google-signin"
              type="button" 
              className="google-signin-btn liquid-glass-google-btn" 
              onClick={handleGoogleSignIn}
              disabled={loading}
            >
              <svg className="google-icon" viewBox="0 0 24 24" width="20" height="20">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>{loading ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
            </button>
          </div>

          <div className="auth-or-divider">
            <span>or with email</span>
          </div>

          {/* Email & Password Form */}
          <form onSubmit={handleEmailAuth} className="auth-form" noValidate>
            {tab === 'signup' && (
              <div className="form-group">
                <label htmlFor="auth-name">Your Name</label>
                <div className="input-with-icon">
                  <User size={16} className="field-icon" />
                  <input
                    id="auth-name"
                    type="text"
                    placeholder="e.g. Alex Rivera"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required={tab === 'signup'}
                  />
                </div>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="auth-email">Email Address</label>
              <div className="input-with-icon">
                <Mail size={16} className="field-icon" />
                <input
                  id="auth-email"
                  type="email"
                  placeholder="you@gmail.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  onBlur={() => setEmailTouched(true)}
                  required
                />
              </div>
              {emailTouched && email.trim().length > 0 && !emailCheck.valid && (
                <div className="auth-field-error">
                  <AlertCircle size={13} />
                  <span>{emailCheck.message}</span>
                </div>
              )}
            </div>

            <div className="form-group auth-password-group">
              <label htmlFor="auth-password">
                {tab === 'signup' ? 'Create Musicly Password' : 'Password'}
              </label>
              <div className="input-with-icon">
                {password.length > 0 ? (
                  <button
                    type="button"
                    className="field-icon"
                    onClick={() => setShowPassword((prev) => !prev)}
                    onMouseDown={(e) => e.preventDefault()}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      pointerEvents: 'auto',
                      zIndex: 3,
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                ) : (
                  <Lock size={16} className="field-icon" />
                )}
                <input
                  id="auth-password"
                  type={password.length > 0 && showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPassword(next);
                    if (next.length === 0 && showPassword) setShowPassword(false);
                    if (error) setError('');
                  }}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                  required
                />
              </div>
              {showPasswordChecklist && (
                <div className="auth-password-popover" role="status" aria-live="polite">
                  <div className="auth-password-popover-arrow" aria-hidden="true" />
                  <p className="auth-password-popover-title">Password must meet the following requirements:</p>
                  <ul className="auth-password-rules-list">
                    {passwordRules.map((rule) => (
                      <li key={rule.id} className={rule.met ? 'is-met' : 'is-unmet'}>
                        <span className="auth-rule-icon" aria-hidden="true">
                          {rule.met ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
                        </span>
                        <span>
                          {rule.label}
                          <strong>{rule.bold}</strong>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <button id="btn-submit-auth" type="submit" className="auth-submit-btn liquid-glass-submit-btn" disabled={loading}>
              {loading ? 'Connecting...' : tab === 'login' ? 'Log In' : 'Create Account'}
            </button>
          </form>

          <div className="auth-coffee-footer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button 
              type="button" 
              className="auth-coffee-link liquid-glass-coffee-pill"
              onClick={() => {
                onClose();
                if (onOpenCoffeeModal) onOpenCoffeeModal();
              }}
              title="Buy me a coffee ☕"
            >
              <span>☕</span> Buy me a coffee
            </button>
            {user && !user.isAnonymous && onLogout && (
              <button
                type="button"
                className="auth-coffee-link liquid-glass-coffee-pill"
                onClick={async () => {
                  playClickSound('normal');
                  await onLogout();
                  onClose();
                }}
                style={{
                  borderColor: 'rgba(248, 113, 113, 0.45)',
                  color: '#fecaca'
                }}
                title="Log out of Musicly"
              >
                <LogOut size={14} /> Log Out
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
