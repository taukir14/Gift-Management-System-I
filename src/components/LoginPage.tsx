import { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ShieldCheck,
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
        `Password reset email sent to ${email.trim()}. Check your inbox (and spam folder) to reset your password and recover access.`,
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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md border border-slate-200 bg-white p-8">
        {/* Brand Header */}
        <div className="flex items-center gap-3.5 border-b border-slate-100 pb-5">
          <img
            src="/assets/aistudio/image_4b7d5cbf.png"
            alt="BAUST Logo"
            className="h-12 w-12 shrink-0 rounded-full border border-slate-200 bg-white p-0.5 object-contain"
          />
          <div>
            <p className="text-xs font-medium text-teal-700">
              BAUST CSE National Fest
            </p>
            <h1 className="mt-0.5 text-xl font-semibold text-slate-900">
              Gift &amp; Prize Management
            </h1>
          </div>
        </div>

        {/* Mode Switcher Tabs for Sign In / Register */}
        {mode !== 'forgot' && (
          <div className="mt-5 grid grid-cols-2 border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-1.5 text-xs font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Email Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-1.5 text-xs font-medium transition-colors ${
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
          <div className="mt-4 border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {activeError}
          </div>
        )}

        {infoMsg && (
          <div className="mt-4 border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            {infoMsg}
          </div>
        )}

        {/* Login Form */}
        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Email Address
              </label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@baust.edu.bd"
                  className="w-full border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline"
                >
                  Forgot mail / password?
                </button>
              </div>
              <div className="relative mt-1">
                <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full border border-slate-300 py-2 pl-9 pr-10 text-sm focus:border-teal-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2 p-0.5 text-slate-400 hover:text-slate-600"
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
              className="w-full bg-teal-700 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {submitting ? 'Signing in...' : 'Sign In with Email'}
            </button>
          </form>
        )}

        {/* Register Form */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Tariqul Islam"
                className="mt-1 w-full border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Email Address
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@baust.edu.bd"
                className="mt-1 w-full border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Password (min 6 characters)
              </label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full border border-slate-300 py-2 pl-3 pr-10 text-sm focus:border-teal-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2 p-0.5 text-slate-400 hover:text-slate-600"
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
              className="flex w-full items-center justify-center gap-2 bg-teal-700 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {submitting ? 'Creating Account...' : 'Create Staff Account'}
            </button>
          </form>
        )}

        {/* Forgot Mail / Password Reset Flow */}
        {mode === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </button>

            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Account &amp; Password Recovery Mail
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Enter your registered email address to receive a password reset link. If you forgot which email address you registered with, contact an Organizing Admin or use Google Sign-In below.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Registered Email Address
              </label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@baust.edu.bd"
                  className="w-full border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || googleLoading}
              className="w-full bg-teal-700 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {submitting ? 'Sending Recovery Mail...' : 'Send Password Reset Mail'}
            </button>
          </form>
        )}

        {/* Divider + Google Sign-In */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-[11px] font-medium text-slate-400">OR</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <button
          type="button"
          disabled={submitting || googleLoading}
          onClick={handleGoogleSignIn}
          className="flex w-full items-center justify-center gap-2 border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4 text-teal-700" />
          {googleLoading ? 'Signing in with Google...' : 'Continue with Google'}
        </button>

        <div className="mt-5 border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
          New accounts default to <span className="font-semibold text-slate-800">Volunteer</span> access. Admins can promote staff under <span className="font-semibold text-slate-800">Inventory &amp; Kits → Staff Roles</span>.
        </div>
      </div>
    </div>
  );
}
