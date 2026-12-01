import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Flame,
  Loader2,
  Lock,
  Mail,
  Moon,
  Play,
  Sun,
  Timer,
  User as UserIcon,
} from 'lucide-react';
import type { ThemeMode } from '../types/workLog';
import { useAuth } from '../contexts/AuthContext';
import { mapFirebaseAuthError } from '../lib/firebase';
import { BrandLogo } from './BrandLogo';
import { VoltStarburst } from './BrandIcons';
import studioHeroImg from '../assets/images/hero_studio_workstation_1796062527079.jpg';

interface AuthPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onBackToLanding: () => void;
  onOpenIntro?: () => void;
}

type AuthMode = 'signin' | 'signup' | 'reset';

const GoogleMark: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.29A7.21 7.21 0 0 1 4.9 12c0-.79.14-1.57.38-2.29V6.62H1.29A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.09Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.29 6.62l3.99 3.09c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

function getPasswordStrength(password: string): {
  label: string;
  score: 0 | 1 | 2 | 3;
} {
  if (!password) return { label: '', score: 0 };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10 || (/[A-Z]/.test(password) && /[0-9]/.test(password))) score += 1;
  if (/[^A-Za-z0-9]/.test(password) && password.length >= 8) score += 1;

  if (score <= 1) return { label: 'Weak — use 6+ chars with numbers', score: 1 };
  if (score === 2) return { label: 'Good strength', score: 2 };
  return { label: 'Strong password', score: 3 };
}

export const AuthPage: React.FC<AuthPageProps> = ({
  theme,
  onToggleTheme,
  onBackToLanding,
  onOpenIntro,
}) => {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } = useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setResetSentTo(null);
  };

  const handleGoogleContinue = async () => {
    setErrorMsg(null);
    setResetSentTo(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResetSentTo(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        await resetPassword(trimmedEmail);
        setResetSentTo(trimmedEmail);
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'signup' && fullName.trim().length < 2) {
      setErrorMsg('Please enter your name so we can personalize your studio.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password should be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(fullName.trim(), trimmedEmail, password);
      } else {
        await signInWithEmail(trimmedEmail, password);
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const isBusy = submitting || googleLoading;

  return (
    <div className="min-h-dvh w-full flex flex-col lg:grid lg:grid-cols-2 overflow-x-clip bg-[#F3F4F6] dark:bg-[#08080A] text-zinc-950 dark:text-white">
      {/* LEFT 50% (DESKTOP lg+): EDGE-TO-EDGE OBSIDIAN VISUAL BRAND SHOWCASE */}
      <aside className="hidden lg:flex relative flex-col justify-between min-h-dvh p-10 xl:p-14 bg-[#08080A] text-white border-r border-white/[0.08] overflow-hidden">
        {/* Monochrome Video-Editing Studio Full-Bleed Background Blend */}
        <img
          src={studioHeroImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover grayscale contrast-125 opacity-30 scale-105"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% -10%, rgba(229, 247, 59, 0.2), rgba(8, 8, 10, 0.72) 48%, rgba(8, 8, 10, 0.96) 100%)',
          }}
        />

        {/* Rotating Concentric Orbital Atom Rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
        >
          <div className="w-[540px] h-[540px] rounded-full border border-white/[0.07] animate-orbit-48 relative">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E5F73B] shadow-[0_0_16px_#E5F73B] absolute top-14 right-14" />
            <span className="w-2 h-2 rounded-full bg-white/50 absolute bottom-20 left-8" />
          </div>
          <div className="w-[380px] h-[380px] rounded-full border border-dashed border-[#E5F73B]/25 animate-orbit-36 absolute">
            <span className="w-2 h-2 rounded-full bg-[#E5F73B] shadow-[0_0_12px_#E5F73B] absolute -top-1 left-1/2 -translate-x-1/2" />
            <span className="w-1.5 h-1.5 rounded-full bg-white/55 absolute bottom-6 right-16" />
          </div>
          <div className="w-[240px] h-[240px] rounded-full border border-white/[0.08] animate-orbit-24 absolute">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B] absolute top-8 left-4" />
          </div>
        </div>

        {/* Top-Left Brand Logo (Always Obsidian-Contrast White + Volt) */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="inline-flex items-center gap-2.5">
            <BrandLogo variant="iconOnly" size="md" />
            <span className="text-[20px] font-extrabold tracking-[-0.03em] leading-none text-white">
              Frame<span className="text-[#E5F73B]">Log</span>
            </span>
          </div>

          {onOpenIntro && (
            <button
              type="button"
              onClick={onOpenIntro}
              className="h-9 px-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-[#E5F73B] text-[#E5F73B]" aria-hidden="true" />
              <span>Watch Intro</span>
            </button>
          )}
        </div>

        {/* Centerpiece Editorial Headline + Orbital Studio Emblem */}
        <div className="relative z-10 my-auto py-8 max-w-lg">
          <h1 className="animate-stagger-1 text-4xl xl:text-[50px] font-extrabold tracking-[-0.035em] leading-[1.08] text-white">
            Log Every Episode.
            <br />
            Own Your{' '}
            <span className="inline-flex items-center gap-2 text-[#E5F73B]">
              <span>Flow.</span>
              <VoltStarburst className="w-7 h-7 xl:w-9 xl:h-9 -mt-5 shrink-0" />
            </span>
          </h1>

          <p className="animate-stagger-2 mt-4 text-sm xl:text-[15px] text-zinc-400 leading-relaxed max-w-md">
            Built for AI video creators producing episodic shows for KukuFM, Story TV, and Pocket FM — exact MIN:SEC logging, goal pacing, and instant client exports.
          </p>

          {/* Ambient Studio Emblem Row (Inspired by reference showcase) */}
          <div className="animate-stagger-3 mt-10 flex items-center gap-3 flex-wrap">
            <div className="animate-float h-11 px-4 rounded-full bg-[#141419]/90 border border-white/12 shadow-xl inline-flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#E5F73B] shadow-[0_0_10px_#E5F73B]" />
              <span className="font-mono text-xs font-bold text-white tabular-nums">18h 42m</span>
              <span className="text-xs text-zinc-400">· Monthly Flow</span>
            </div>

            <div className="animate-float-delayed h-11 pl-4 pr-2 rounded-full bg-[#141419]/90 border border-white/12 shadow-xl inline-flex items-center gap-2.5">
              <span className="text-xs font-semibold text-zinc-200">KukuFM · Ep 14</span>
              <span className="px-2.5 py-1 rounded-full bg-[#E5F73B] text-[#09090B] font-mono text-[11px] font-extrabold tabular-nums">
                04:35
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Floating Feature Highlight Pills */}
        <div className="relative z-10 flex flex-wrap items-center gap-2.5 animate-stagger-4">
          <span className="h-9 px-3.5 rounded-full bg-white/[0.06] border border-white/[0.1] inline-flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <Timer className="w-3.5 h-3.5 text-[#E5F73B]" aria-hidden="true" />
            <span>Multi-Episode MIN:SEC</span>
          </span>
          <span className="h-9 px-3.5 rounded-full bg-white/[0.06] border border-white/[0.1] inline-flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#E5F73B]" aria-hidden="true" />
            <span>Instant A4 PDF &amp; Excel</span>
          </span>
          <span className="h-9 px-3.5 rounded-full bg-white/[0.06] border border-white/[0.1] inline-flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <Flame className="w-3.5 h-3.5 text-[#E5F73B]" aria-hidden="true" />
            <span>Real-Time Streaks</span>
          </span>
        </div>
      </aside>

      {/* RIGHT 50% (DESKTOP lg+) / FULL-BLEED 100dvh (MOBILE < lg): AUTH WORKSPACE */}
      <main className="relative flex-1 min-h-dvh w-full ambient-canvas flex flex-col justify-between px-5 sm:px-8 py-5 sm:py-8 lg:px-12 xl:px-16 overflow-hidden">
        {/* Mobile-only subtle orbital rings behind header */}
        <div
          aria-hidden="true"
          className="lg:hidden pointer-events-none select-none absolute -top-24 left-1/2 -translate-x-1/2 w-[360px] h-[360px] rounded-full border border-zinc-900/[0.07] dark:border-white/[0.06] animate-orbit-48"
        >
          <span className="w-2 h-2 rounded-full bg-[#E5F73B] shadow-[0_0_12px_#E5F73B] absolute bottom-6 right-12" />
        </div>

        {/* Top Utility Bar */}
        <div className="relative z-10 w-full flex items-center justify-between gap-3">
          {/* Mobile Brand + Back */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <button
              type="button"
              onClick={onBackToLanding}
              aria-label="Back to landing page"
              className="w-10 h-10 rounded-full fl-nested flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-white/25 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <BrandLogo variant="full" size="sm" />
          </div>

          {/* Desktop subtle Back to Home */}
          <button
            type="button"
            onClick={onBackToLanding}
            className="hidden lg:inline-flex h-10 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-white/25 items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </button>

          {/* Right Controls: Watch Intro (mobile) + Dark/Light Toggle */}
          <div className="flex items-center gap-2">
            {onOpenIntro && (
              <button
                type="button"
                onClick={onOpenIntro}
                className="lg:hidden h-10 px-3.5 rounded-full fl-nested text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-[#5C6600] dark:text-[#E5F73B]" aria-hidden="true" />
                <span>Tour</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="w-10 h-10 rounded-full fl-nested flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-[#E5F73B]/50 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
              ) : (
                <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Centered Spacious Auth Form */}
        <div className="relative z-10 w-full max-w-[430px] mx-auto my-auto py-8">
          <div className="animate-stagger-1 mb-7">
            <h2 className="text-3xl sm:text-[34px] font-extrabold tracking-[-0.03em] leading-tight text-zinc-950 dark:text-white">
              {mode === 'signin' && 'Welcome back'}
              {mode === 'signup' && 'Create your studio'}
              {mode === 'reset' && 'Reset password'}
            </h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              {mode === 'signin' && 'Sign in to access your work logs, goals, and reports.'}
              {mode === 'signup' && 'Start tracking episodic AI video output in seconds.'}
              {mode === 'reset' && 'Enter your account email and we will send a reset link.'}
            </p>
          </div>

          {/* Sliding-Pill Mode Switcher (Sign In | Create Account) */}
          {mode !== 'reset' && (
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="animate-stagger-2 relative grid grid-cols-2 p-1 rounded-full fl-nested mb-6"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#E5F73B] shadow-xs transition-transform duration-250 ease-out ${
                  mode === 'signup' ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => switchMode('signin')}
                className={`relative z-10 h-10 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  mode === 'signin'
                    ? 'text-[#09090B]'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchMode('signup')}
                className={`relative z-10 h-10 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'text-[#09090B]'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {/* Google Sign-In Button */}
          {mode !== 'reset' && (
            <div className="animate-stagger-2">
              <button
                type="button"
                onClick={() => void handleGoogleContinue()}
                disabled={isBusy}
                className="w-full h-12 px-5 rounded-full bg-white dark:bg-[#17171D] hover:bg-zinc-50 dark:hover:bg-[#1F1F27] border border-zinc-300 dark:border-white/[0.12] hover:border-zinc-400 dark:hover:border-white/25 hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.99] text-zinc-950 dark:text-white text-sm font-semibold flex items-center justify-center gap-3 transition-all duration-150 cursor-pointer disabled:opacity-60 disabled:pointer-events-none shadow-sm"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-zinc-500 dark:text-[#E5F73B]" />
                ) : (
                  <GoogleMark className="w-5 h-5 shrink-0" />
                )}
                <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>

              {/* Horizontal Hairline Divider */}
              <div className="my-5 flex items-center gap-3">
                <div className="flex-1 h-px bg-zinc-200 dark:bg-white/[0.09]" />
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  or continue with email
                </span>
                <div className="flex-1 h-px bg-zinc-200 dark:bg-white/[0.09]" />
              </div>
            </div>
          )}

          {/* Friendly Inline Error Alert */}
          {errorMsg && (
            <div
              role="alert"
              className="mb-4 p-3.5 rounded-2xl border border-red-500/35 bg-red-500/10 flex items-start gap-2.5 text-xs font-medium text-red-700 dark:text-red-300 animate-panel-enter"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Password Reset Success Notice */}
          {resetSentTo && (
            <div
              role="status"
              className="mb-4 p-3.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 flex items-start gap-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 animate-panel-enter"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" aria-hidden="true" />
              <span>
                Password reset instructions were sent to <strong>{resetSentTo}</strong>. Check your inbox and spam folder.
              </span>
            </div>
          )}

          {/* Email & Password Form */}
          <form onSubmit={handleEmailSubmit} className="animate-stagger-3 space-y-4" noValidate>
            {mode === 'signup' && (
              <div className="animate-panel-enter">
                <label
                  htmlFor="auth-fullname"
                  className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
                >
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon
                    className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-fullname"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Sharma"
                    disabled={isBusy}
                    className="w-full h-12 pl-11 pr-4 rounded-[18px] bg-white dark:bg-[#16161C] border border-zinc-200 dark:border-white/[0.1] text-[16px] sm:text-sm font-medium text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] transition-colors"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="creator@studio.com"
                  disabled={isBusy}
                  className="w-full h-12 pl-11 pr-4 rounded-[18px] bg-white dark:bg-[#16161C] border border-zinc-200 dark:border-white/[0.1] text-[16px] sm:text-sm font-medium text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] transition-colors"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                  >
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-[#E5F73B] transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                    disabled={isBusy}
                    className="w-full h-12 pl-11 pr-12 rounded-[18px] bg-white dark:bg-[#16161C] border border-zinc-200 dark:border-white/[0.1] text-[16px] sm:text-sm font-medium text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Password Strength Hint in Create Account */}
                {mode === 'signup' && password.length > 0 && (
                  <div className="mt-2 space-y-1 animate-panel-enter">
                    <div className="grid grid-cols-3 gap-1.5">
                      {[1, 2, 3].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full transition-colors ${
                            strength.score >= step
                              ? strength.score === 1
                                ? 'bg-amber-500'
                                : 'bg-[#E5F73B]'
                              : 'bg-zinc-200 dark:bg-white/10'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{strength.label}</p>
                  </div>
                )}
              </div>
            )}

            {/* Signature Primary Submit CTA Pill with Sheen Sweep, Volt Glow & Tactile Press */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isBusy}
                className="btn-volt-sheen group w-full h-14 rounded-full bg-[#111114] dark:bg-[#1B1B22] text-white pl-6 pr-2 flex items-center justify-between border border-zinc-900/15 dark:border-white/12 hover:bg-[#1A1A20] dark:hover:bg-[#24242E] hover:border-[#E5F73B]/45 hover:shadow-[0_0_26px_rgba(229,247,59,0.22)] active:scale-[0.98] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B] disabled:opacity-60 disabled:pointer-events-none cursor-pointer shadow-lg"
              >
                <span className="text-[15px] font-bold tracking-tight whitespace-nowrap">
                  {mode === 'signin' && (submitting ? 'Signing In...' : 'Sign In')}
                  {mode === 'signup' && (submitting ? 'Creating Account...' : 'Create Account')}
                  {mode === 'reset' && (submitting ? 'Sending Link...' : 'Send Reset Link')}
                </span>
                <span className="w-10 h-10 rounded-full bg-[#E5F73B] group-hover:bg-[#D8EB2B] text-[#09090B] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:translate-x-0.5">
                  {submitting ? (
                    <Loader2 className="w-5 h-5 animate-spin stroke-[2.5]" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
                  )}
                </span>
              </button>
            </div>
          </form>

          {/* Footer Mode Helper */}
          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="mt-5 w-full text-center text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-[#E5F73B] transition-colors cursor-pointer"
            >
              ← Return to Sign In
            </button>
          )}
        </div>

        {/* Bottom Footnote */}
        <div className="relative z-10 w-full flex flex-wrap items-center justify-center lg:justify-between gap-x-4 gap-y-1.5 text-xs text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B]" aria-hidden="true" />
            <span>Built by Nihal Pawar</span>
          </span>
          {onOpenIntro && (
            <button
              type="button"
              onClick={onOpenIntro}
              className="hidden lg:inline font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-[#E5F73B] transition-colors cursor-pointer"
            >
              Product Tour →
            </button>
          )}
        </div>
      </main>
    </div>
  );
};
