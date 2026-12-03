import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  User,
  UserPlus,
} from 'lucide-react';
import {
  formatFirebaseAuthError,
  registerWithEmail,
  sendResetPasswordEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firestoreService';

type AuthMode = 'login' | 'register' | 'forgot';

interface LoginPageProps {
  externalError?: string | null;
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function LoginPage({ externalError }: LoginPageProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const activeError = errorMsg ?? externalError ?? null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await registerWithEmail(fullName, email, password);
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await sendResetPasswordEmail(email);
      setInfoMsg(
        `Password reset email sent to ${email.trim()}. Please check your inbox and spam folder to recover access.`,
      );
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-900 px-4 py-8 sm:px-6 lg:px-10">
      <img
        src="/assets/aistudio/image_d93a4c6d.png"
        alt="Login background"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-slate-950/20"
      />
      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-white/25 bg-white/92 shadow-2xl backdrop-blur-md lg:grid-cols-12">
        {/* Left Brand & Operations Overview Panel */}
        <div className="flex flex-col justify-between bg-slate-900/95 p-8 text-slate-200 sm:p-10 lg:col-span-5">
          <div>
            <div className="flex items-center gap-3.5">
              <img
                src="/assets/aistudio/image_4b7d5cbf.png"
                alt="BAUST Logo"
                referrerPolicy="no-referrer"
                className="h-12 w-12 shrink-0 rounded-full bg-white p-0.5 object-contain"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-teal-400">
                  BAUST CSE National Fest
                </p>
                <p className="mt-0.5 font-display text-base font-semibold tracking-tight text-white">
                  Gift &amp; Prize Portal
                </p>
              </div>
            </div>

            <div className="mt-10">
              <h1 className="font-display text-2xl font-semibold leading-snug tracking-tight text-white sm:text-[28px] [text-wrap:balance]">
                Centralized Gift, Kit &amp; Prize Operations
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Built for organizers and desk volunteers to verify participant passes, issue kits accurately, and log every prize disbursement in real time.
              </p>
            </div>

            <div className="mt-8 space-y-5 border-t border-slate-800 pt-7">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  01. Participant QR Verification
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Scan QR passes to match registered T-shirt sizes and prevent duplicate kit claims.
                </p>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  02. Teacher &amp; Judge Gift Desk
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Serve faculty guests and contest judges directly without requiring QR codes.
                </p>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  03. Audited Prize &amp; Stock Control
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Monitor live remaining stock, low-stock alerts, and locked handover audit trails.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-10 border-t border-slate-800 pt-5 text-xs text-slate-400">
            Department of Computer Science &amp; Engineering · BAUST
          </div>
        </div>

        {/* Right Authentication Form Panel */}
        <div className="relative flex flex-col justify-center bg-white/90 p-8 backdrop-blur-sm sm:p-10 lg:col-span-7 lg:px-12 lg:py-12">
          <div className="relative z-10 mx-auto w-full max-w-md">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                {mode === 'login'
                  ? 'Sign in to your account'
                  : mode === 'register'
                    ? 'Create a staff account'
                    : 'Recover your account'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                {mode === 'login'
                  ? 'Enter your email and password or continue with Google.'
                  : mode === 'register'
                    ? 'Register as a fest desk volunteer with your email address.'
                    : 'We will send a password reset link to your registered email.'}
              </p>
            </div>

            {mode !== 'forgot' && (
              <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            {activeError && (
              <div
                role="alert"
                className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-800"
              >
                {activeError}
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs leading-relaxed text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>{infoMsg}</span>
              </div>
            )}

            {/* Email & Password Sign In */}
            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Email Address
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@baust.edu.bd"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline whitespace-nowrap"
                    >
                      Forgot mail / password?
                    </button>
                  </div>
                  <div className="relative mt-1.5">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || googleLoading}
                  className="mt-2 flex w-full items-center justify-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:opacity-50 whitespace-nowrap"
                >
                  {submitting ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            )}

            {/* Create Staff Account */}
            {mode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Full Name
                  </label>
                  <div className="relative mt-1.5">
                    <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="reg-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Tariqul Islam"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Email Address
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="reg-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@baust.edu.bd"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password (minimum 6 characters)
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || googleLoading}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:opacity-50 whitespace-nowrap"
                >
                  <UserPlus className="h-4 w-4" />
                  {submitting ? 'Creating Account...' : 'Create Staff Account'}
                </button>
              </form>
            )}

            {/* Forgot Mail / Password Reset Flow */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Sign In
                </button>

                <p className="text-xs leading-relaxed text-slate-600">
                  Enter the email address linked to your account to receive a password reset link. If you forgot which email address you used, contact an Organizing Admin or sign in with Google below.
                </p>

                <div>
                  <label
                    htmlFor="forgot-email"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Registered Email Address
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="forgot-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@baust.edu.bd"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || googleLoading}
                  className="flex w-full items-center justify-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:opacity-50 whitespace-nowrap"
                >
                  {submitting ? 'Sending Reset Mail...' : 'Send Recovery Mail'}
                </button>
              </form>
            )}

            {/* Divider + Google Sign-In */}
            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs font-medium text-slate-400">or</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              disabled={submitting || googleLoading}
              onClick={handleGoogleSignIn}
              className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 disabled:opacity-50 whitespace-nowrap"
            >
              <GoogleMark />
              {googleLoading ? 'Signing in with Google...' : 'Continue with Google'}
            </button>

            <p className="mt-6 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
              New accounts begin with Volunteer access. Admins can assign Admin permissions under Inventory &amp; Kits · Staff Roles.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
