'use client';

import { useRef, useState } from 'react';
import {
  CapWidgetField,
  type CapWidgetFieldHandle,
} from '@/components/cap/cap-widget-field';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import FadeIn from '@/components/fade-in';
import { useRouter, useSearchParams } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { getBrowserSupabase } from '@/lib/supabase';
import { labelForLoginNext } from '@/lib/login-next-label';
import { toRelativeNext } from '@/lib/safe-redirect';
import { routes } from '@/lib/routes';
import Link from 'next/link';
import { isGoogleOAuthEnabled } from '@/lib/auth/google-oauth-enabled';
import {
  isCompleteEmailOtp,
  isValidEmailForOtp,
  mapEmailOtpError,
  normalizeEmailOtp,
} from '@/lib/auth/email-otp';
import { resolvePostAuthDestination } from '@/lib/auth/post-auth-destination';
import { EmailOtpInput } from '@/components/auth/email-otp-input';

type LoginMode = 'email-otp' | 'password';

export default function LoginClient() {
  const [mode, setMode] = useState<LoginMode>('email-otp');
  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email');
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [error, setError] = useState('');
  const [otpSentAt, setOtpSentAt] = useState<number | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const capRef = useRef<CapWidgetFieldHandle>(null);

  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNextParam = searchParams.get('next');
  const nextPath = toRelativeNext(rawNextParam);
  const hasExplicitNext = Boolean(rawNextParam?.trim());
  const supabase = getBrowserSupabase();
  const googleEnabled = isGoogleOAuthEnabled();

  const finishAuth = (user: User) => {
    router.push(resolvePostAuthDestination(user, nextPath));
    router.refresh();
  };

  const handleSendEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!ageConfirmed) {
      setError('Du må bekrefte at du er 16 år eller eldre for å fortsette.');
      return;
    }
    if (!isValidEmailForOtp(email)) {
      setFieldErrors({ email: 'Skriv inn en gyldig e-postadresse.' });
      return;
    }
    setFieldErrors({});

    setIsLoading(true);
    try {
      const capToken = await capRef.current?.solveForToken();
      if (!capToken) {
        setError('Bekreft at du er et menneske før vi sender koden.');
        setIsLoading(false);
        return;
      }

      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: true,
          data: { age_confirmed_16: true },
          captchaToken: capToken,
        },
      });

      if (otpError) {
        setError(mapEmailOtpError(otpError.message));
        setIsLoading(false);
        return;
      }

      setOtpStep('code');
      setOtp('');
      setOtpVerified(false);
      setOtpSentAt(Date.now());
    } catch {
      setError('Kunne ikke sende kode. Prøv igjen om litt.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) {
      return;
    }
    setError('');
    const token = normalizeEmailOtp(otp);
    if (!isCompleteEmailOtp(token)) {
      setError('Skriv inn den 6-sifrede koden fra e-posten.');
      return;
    }

    setIsLoading(true);
    try {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token,
        type: 'email',
      });
      if (verifyError) {
        setError(mapEmailOtpError(verifyError.message));
        setIsLoading(false);
        return;
      }
      if (data.user) {
        setOtpVerified(true);
        try {
          await fetch('/api/auth/welcome-email', { method: 'POST' });
        } catch {
          // optional
        }
        finishAuth(data.user);
      }
    } catch {
      setError('Kunne ikke bekrefte koden.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (otpSentAt && Date.now() - otpSentAt < 30_000) {
      setError('Vent litt før du ber om en ny kode.');
      return;
    }
    setError('');
    setIsLoading(true);
    try {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true },
      });
      if (otpError) {
        setError(mapEmailOtpError(otpError.message));
      } else {
        setOtpSentAt(Date.now());
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    const nextFieldErrors: { email?: string; password?: string } = {};
    if (!email.trim()) {
      nextFieldErrors.email = 'Skriv inn e-postadressen din.';
    } else if (!isValidEmailForOtp(email)) {
      nextFieldErrors.email = 'E-postadressen ser ikke gyldig ut.';
    }
    if (!password) {
      nextFieldErrors.password = 'Skriv inn passordet.';
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setIsLoading(false);
      return;
    }
    setFieldErrors({});

    try {
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError(signInError.message);
        setIsLoading(false);
        return;
      }
      if (signInData.user) {
        finishAuth(signInData.user);
      }
    } catch {
      setError('En uventet feil oppstod.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialLogin = async () => {
    if (!ageConfirmed) {
      setError('Du må bekrefte at du er 16 år eller eldre for å fortsette.');
      return;
    }
    setIsLoading(true);
    setError('');
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    if (oauthError) {
      setError(oauthError.message);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <FadeIn delay={0.1}>
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <Link
            href={routes.home}
            className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground hover:text-brand"
          >
            ← Til forsiden
          </Link>
          <div className="flex justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand/10">
              <ShieldCheck className="h-8 w-8 text-brand" />
            </div>
          </div>
          <h1 className="mt-6 text-center text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Logg inn eller registrer deg
          </h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Gratis konto med e-postkode eller Google. Ingen SMS.
          </p>
          {hasExplicitNext ? (
            <p className="mt-2 text-center text-sm text-muted-foreground">
              Fortsett til{' '}
              <span className="font-medium text-foreground">{labelForLoginNext(nextPath)}</span> etter innlogging.
            </p>
          ) : null}
        </div>
      </FadeIn>

      <FadeIn delay={0.2} direction="up">
        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="rounded-2xl border border-border bg-card px-4 py-6 shadow-sm sm:rounded-3xl sm:px-10 sm:py-8">
            {error ? (
              <div className="mb-6 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            ) : null}

            <label className="mb-6 flex gap-3 text-sm text-foreground">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 shrink-0 accent-brand"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                data-age-confirm=""
              />
              <span className="space-y-1">
                <span className="block">Jeg bekrefter at jeg er 16 år eller eldre</span>
                <span className="block text-xs text-muted-foreground">
                  Les{' '}
                  <Link href={routes.personvern} className="underline hover:text-brand">
                    personvernerklæringen
                  </Link>{' '}
                  og{' '}
                  <Link href={routes.vilkar} className="underline hover:text-brand">
                    brukervilkårene
                  </Link>
                  .
                </span>
              </span>
            </label>

            {googleEnabled ? (
              <button
                type="button"
                onClick={() => void handleSocialLogin()}
                disabled={isLoading || !ageConfirmed}
                data-google-oauth=""
                className="mb-6 flex w-full items-center justify-center gap-3 rounded-xl border border-border bg-card py-3 px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted/50 disabled:opacity-50"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </svg>
                Fortsett med Google
              </button>
            ) : null}

            {mode === 'email-otp' ? (
              <>
                {otpStep === 'email' ? (
                  <form className="space-y-6" onSubmit={handleSendEmailOtp} noValidate>
                    <CapWidgetField ref={capRef} action="signup" className="pt-1" />
                    <div>
                      <label htmlFor="email" className="block text-sm font-medium text-foreground">
                        E-post
                      </label>
                      <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                        }}
                        className="mt-1 block w-full rounded-xl border border-border px-3 py-3 text-sm shadow-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand/30"
                      />
                      {fieldErrors.email ? (
                        <p className="mt-1 text-sm text-destructive" role="alert">
                          {fieldErrors.email}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="submit"
                      disabled={isLoading || !ageConfirmed}
                      data-email-otp-send=""
                      className="flex w-full min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-3 text-sm font-medium text-brand-foreground hover:bg-brand/90 disabled:opacity-50"
                    >
                      {isLoading ? 'Sender …' : 'Send 6-sifret kode'}
                    </button>
                  </form>
                ) : (
                  <form className="space-y-6" onSubmit={handleVerifyEmailOtp} noValidate>
                    <p className="text-sm text-muted-foreground">
                      Vi sendte en kode til <span className="font-medium text-foreground">{email}</span>.
                    </p>
                    <div>
                      <label id="email-otp-label" htmlFor="email-otp" className="block text-sm font-medium text-foreground">
                        6-sifret kode
                      </label>
                      <div className="mt-2">
                        <EmailOtpInput
                          id="email-otp"
                          value={otp}
                          onChange={(next) => {
                            setOtp(next);
                            if (error) {
                              setError('');
                            }
                          }}
                          disabled={isLoading}
                          error={Boolean(error && !otpVerified)}
                          success={otpVerified}
                          autoFocus
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={isLoading}
                      data-email-otp-verify=""
                      className="flex w-full min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-3 text-sm font-medium text-brand-foreground hover:bg-brand/90 disabled:opacity-50"
                    >
                      {isLoading ? 'Bekrefter …' : 'Bekreft og fortsett'}
                    </button>
                    <EmailOtpActions
                      onBack={() => setOtpStep('email')}
                      onResend={() => void handleResendOtp()}
                      resendDisabled={isLoading}
                    />
                  </form>
                )}
              </>
            ) : (
              <form className="space-y-6" onSubmit={handlePasswordLogin} noValidate>
                <div>
                  <label htmlFor="email-password" className="block text-sm font-medium text-foreground">
                    E-post
                  </label>
                  <input
                    id="email-password"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-border px-3 py-3 text-sm shadow-sm"
                  />
                </div>
                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-foreground">
                    Passord
                  </label>
                  <input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-border px-3 py-3 text-sm shadow-sm"
                  />
                  <p className="mt-2 text-right">
                    <Link href={routes.glemtPassord} className="text-sm font-medium text-brand hover:text-brand/80">
                      Glemt passord?
                    </Link>
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex w-full min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-3 text-sm font-medium text-brand-foreground hover:bg-brand/90 disabled:opacity-50"
                >
                  {isLoading ? 'Logger inn …' : 'Logg inn med passord'}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </button>
              </form>
            )}

            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'email-otp' ? 'password' : 'email-otp');
                  setError('');
                  setOtpStep('email');
                }}
                className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:text-brand/80"
              >
                {mode === 'email-otp' ? 'Har du passord fra før? Logg inn med passord' : 'Bruk e-postkode i stedet'}
              </button>
            </div>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}

function EmailOtpActions({
  onBack,
  onResend,
  resendDisabled,
}: {
  onBack: () => void;
  onResend: () => void;
  resendDisabled: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-11 items-center justify-center text-sm text-muted-foreground hover:text-foreground"
      >
        Endre e-post
      </button>
      <button
        type="button"
        onClick={onResend}
        disabled={resendDisabled}
        data-email-otp-resend=""
        className="inline-flex min-h-11 items-center justify-center text-sm font-medium text-brand hover:underline disabled:opacity-50"
      >
        Send kode på nytt
      </button>
    </div>
  );
}