import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { mapAuthErrorMessage, useAuth } from '../context/AuthContext';
import { BOOTSTRAPPED_ADMIN_EMAIL, type AppPage } from '../types/exchange';

interface LoginPageProps {
  onNavigate: (page: AppPage) => void;
  onSuccessToast: (message: string) => void;
}

export function LoginPage({ onNavigate, onSuccessToast }: LoginPageProps) {
  const { signInWithEmail, signInWithGoogle, sendPasswordReset } = useAuth();

  const [roleTab, setRoleTab] = useState<'participant' | 'admin'>('participant');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signInWithEmail(email.trim(), password);
      if (res.isAdmin) {
        onSuccessToast('Signed in as Organizer / Admin.');
        onNavigate('admin');
      } else if (res.needsEnrollment) {
        onNavigate('dashboard');
      } else {
        onSuccessToast('Welcome back!');
        onNavigate('dashboard');
      }
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (res.isAdmin) {
        onSuccessToast('Signed in as Organizer / Admin.');
        onNavigate('admin');
      } else if (res.needsEnrollment) {
        onNavigate('register');
      } else {
        onSuccessToast('Welcome back!');
        onNavigate('dashboard');
      }
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!resetEmail.trim()) {
      setError('Please enter your registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordReset(resetEmail.trim());
      setNotice('Password reset instructions have been sent to your email address.');
      setForgotMode(false);
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-3">
          {!forgotMode && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F3EFEA] rounded-xl border border-[#E6DFD5]">
              <button
                type="button"
                onClick={() => {
                  setRoleTab('participant');
                  setError(null);
                }}
                className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors min-h-[38px] ${
                  roleTab === 'participant'
                    ? 'bg-white text-[#1C1917] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Participant
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoleTab('admin');
                  setError(null);
                }}
                className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors min-h-[38px] ${
                  roleTab === 'admin'
                    ? 'bg-white text-[#1B4332] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Organizer / Admin
              </button>
            </div>
          )}

          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              {forgotMode
                ? 'Reset Password'
                : roleTab === 'admin'
                  ? 'Organizer Admin Sign In'
                  : 'Log In'}
            </h1>
            <p className="text-sm text-[#57534E]">
              {forgotMode
                ? 'Enter your email address and we will send you a password reset link.'
                : roleTab === 'admin'
                  ? `Sign in with the organizer Google account (${BOOTSTRAPPED_ADMIN_EMAIL}) or an approved admin account.`
                  : 'Access your Christmas Exchange dashboard and Spin the Wheel turn.'}
            </p>
          </div>
        </div>

        {roleTab === 'admin' && !forgotMode && (
          <div className="bg-[#F3EFEA] border border-[#E6DFD5] rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-[#1B4332]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Using <strong>Sign in with Google</strong> with {BOOTSTRAPPED_ADMIN_EMAIL} verifies
              your organizer role immediately and opens the Admin Console.
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="bg-[#9B2226]/10 border border-[#9B2226]/30 rounded-xl p-3.5 text-sm text-[#9B2226]"
          >
            {error}
          </div>
        )}

        {notice && (
          <div className="bg-[#1B4332]/10 border border-[#1B4332]/30 rounded-xl p-3.5 text-sm text-[#1B4332]">
            {notice}
          </div>
        )}

        {forgotMode ? (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1B4332] min-h-[44px]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-6 bg-[#1B4332] text-white text-sm font-semibold rounded-xl hover:bg-[#143326] transition-colors min-h-[46px] disabled:opacity-50"
            >
              {submitting ? 'Sending...' : 'Send Reset Link'}
            </button>

            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setError(null);
              }}
              className="w-full py-2.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] min-h-[44px]"
            >
              Back to Log in
            </button>
          </form>
        ) : (
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleLogin}
              className={`w-full py-3 px-4 rounded-xl text-sm font-semibold transition-colors min-h-[46px] disabled:opacity-50 ${
                roleTab === 'admin'
                  ? 'bg-[#1B4332] text-white hover:bg-[#143326]'
                  : 'bg-white border border-[#E6DFD5] text-[#1C1917] hover:bg-[#F3EFEA]'
              }`}
            >
              {roleTab === 'admin' ? 'Sign in with Google as Organizer' : 'Sign in with Google'}
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E6DFD5]" />
              <span className="px-3 text-xs text-[#57534E]">or use email and password</span>
              <div className="flex-grow border-t border-[#E6DFD5]" />
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={roleTab === 'admin' ? BOOTSTRAPPED_ADMIN_EMAIL : 'you@example.com'}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1B4332] min-h-[44px]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="text-sm font-medium text-[#1C1917]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      setForgotMode(true);
                      setError(null);
                    }}
                    className="text-xs font-medium text-[#1B4332] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-3.5 pr-11 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1B4332] min-h-[44px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#1C1917]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-6 bg-[#9B2226] text-white text-sm font-semibold rounded-xl hover:bg-[#7D1A1E] transition-colors min-h-[48px] disabled:opacity-50"
              >
                {submitting ? 'Logging in...' : 'Log in'}
              </button>
            </form>
          </>
        )}

        <p className="text-center text-sm text-[#57534E]">
          New to the exchange?{' '}
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="font-semibold text-[#1B4332] hover:underline"
          >
            Register
          </button>
        </p>
      </div>
    </div>
  );
}
