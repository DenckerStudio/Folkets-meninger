'use client';

import { useRef, useState } from 'react';
import {
  CapWidgetField,
  type CapWidgetFieldHandle,
} from '@/components/cap/cap-widget-field';
import { ShieldCheck, ArrowRight, Phone } from 'lucide-react';
import FadeIn from '@/components/fade-in';
import { useRouter, useSearchParams } from 'next/navigation';
import { getBrowserSupabase } from '@/lib/supabase';
import { onboardingPathWithNext, shouldStartSignupOnboarding } from '@/lib/onboarding';
import { labelForLoginNext } from '@/lib/login-next-label';
import { toRelativeNext } from '@/lib/safe-redirect';
import { routes } from '@/lib/routes';
import Link from 'next/link';

export default function LoginClient() {
  const [isLoading, setIsLoading] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [showPhoneVerify, setShowPhoneVerify] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const capRef = useRef<CapWidgetFieldHandle>(null);

  const emailLooksValid = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNextParam = searchParams.get('next');
  const nextPath = toRelativeNext(rawNextParam);
  const hasExplicitNext = Boolean(rawNextParam?.trim());
  const supabase = getBrowserSupabase();

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    const nextFieldErrors: { email?: string; password?: string } = {};
    if (!email.trim()) {
      nextFieldErrors.email = 'Skriv inn e-postadressen din.';
    } else if (!emailLooksValid(email)) {
      nextFieldErrors.email = 'E-postadressen ser ikke gyldig ut.';
    }
    if (!password) {
      nextFieldErrors.password = 'Skriv inn passordet.';
    } else if (isRegister && password.length < 8) {
      nextFieldErrors.password = 'Passordet må være minst 8 tegn.';
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setIsLoading(false);
      return;
    }
    setFieldErrors({});

    try {
      if (isRegister) {
        if (!ageConfirmed) {
          setError('Du må bekrefte at du er 16 år eller eldre for å registrere deg.');
          setIsLoading(false);
          return;
        }
        const trimmedFirst = firstName.trim();
        const trimmedLast = lastName.trim();
        if (trimmedFirst.length < 2 || trimmedLast.length < 2) {
          setError('Fornavn og etternavn må være minst 2 tegn.');
          setIsLoading(false);
          return;
        }
        const capToken = await capRef.current?.solveForToken();
        if (!capToken) {
          setError('Bekreft at du er et menneske før du registrerer deg.');
          setIsLoading(false);
          return;
        }

        const registerRes = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            firstName: trimmedFirst,
            lastName: trimmedLast,
            capToken,
          }),
        });
        const registerData = (await registerRes.json().catch(() => ({}))) as { error?: string };
        if (!registerRes.ok) {
          setError(registerData.error || 'Kunne ikke opprette kontoen. Prøv igjen.');
          setIsLoading(false);
          return;
        }

        const { error: signInAfterRegisterError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInAfterRegisterError) {
          setError(signInAfterRegisterError.message);
          setIsLoading(false);
          return;
        }
        setShowPhoneVerify(true);
      } else {
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) {
          setError(signInError.message);
          setIsLoading(false);
          return;
        }
        if (shouldStartSignupOnboarding(signInData.user)) {
          router.push(onboardingPathWithNext(nextPath));
        } else {
          router.push(nextPath);
        }
        router.refresh();
      }
    } catch {
      setError('En uventet feil oppstod.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialLogin = async (provider: 'google' | 'github') => {
    if (isRegister && !ageConfirmed) {
      setError('Du må bekrefte at du er 16 år eller eldre for å registrere deg.');
      return;
    }
    setIsLoading(true);
    setError('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    if (error) {
      setError(error.message);
      setIsLoading(false);
    }
  };

  const handleSendOtp = async () => {
    if (!phone) return;
    setIsLoading(true);
    setError('');
    const { error } = await supabase.auth.signInWithOtp({ phone });
    if (error) {
      setError('Kunne ikke sende SMS. Sjekk nummeret og prøv igjen.');
    }
    setIsLoading(false);
  };

  const handleVerifyOtp = async () => {
    if (!otp) return;
    setIsLoading(true);
    setError('');
    const { error } = await supabase.auth.verifyOtp({
      phone,
      token: otp,
      type: 'sms',
    });
    if (error) {
      setError('Ugyldig kode. Prøv igjen.');
      setIsLoading(false);
      return;
    }
    try {
      await fetch('/api/auth/welcome-email', { method: 'POST' });
    } catch {
      // ignore
    }
    router.push(onboardingPathWithNext(nextPath));
    router.refresh();
  };

  if (showPhoneVerify) {
    return (
      <div className="flex flex-col px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <FadeIn delay={0.1}>
          <div className="sm:mx-auto sm:w-full sm:max-w-md">
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/50 rounded-2xl flex items-center justify-center">
                <Phone className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
            <h2 className="mt-6 text-center text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">Bekreft telefonnummer</h2>
            <p className="mt-2 text-center text-sm text-muted-foreground">
              SMS-bekreftelse er valgfri — du kan hoppe over og fortsette med e-postkontoen.
            </p>
          </div>
        </FadeIn>

        <FadeIn delay={0.2} direction="up">
          <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
            <div className="bg-card py-6 px-4 shadow-sm rounded-2xl sm:py-8 sm:rounded-3xl sm:px-10 border border-border space-y-6">
              {error && <div className="bg-destructive/10 border border-destructive/30 text-destructive px-4 py-3 rounded-xl text-sm">{error}</div>}

              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-foreground">
                  Telefonnummer (med landskode)
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    id="phone"
                    type="tel"
                    placeholder="+47 XXX XX XXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="appearance-none block w-full px-3 py-3 border border-border rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-brand/30 focus:border-brand sm:text-sm"
                  />
                  <button
                    onClick={handleSendOtp}
                    disabled={isLoading || !phone}
                    className="min-h-11 px-4 py-3 bg-brand text-brand-foreground rounded-xl text-sm font-medium hover:bg-brand/90 disabled:opacity-50 whitespace-nowrap"
                  >
                    Send SMS
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="otp" className="block text-sm font-medium text-foreground">
                  Verifiseringskode
                </label>
                <div className="mt-1">
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="appearance-none block w-full px-3 py-3 border border-border rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-brand/30 focus:border-brand sm:text-sm tracking-widest text-center text-lg"
                  />
                </div>
              </div>

              <button
                onClick={handleVerifyOtp}
                disabled={isLoading || !otp}
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-colors"
              >
                {isLoading ? 'Bekrefter …' : 'Bekreft og fortsett'}
              </button>

              <button
                type="button"
                onClick={() => {
                  router.push(onboardingPathWithNext(nextPath));
                  router.refresh();
                }}
                className="inline-flex min-h-11 w-full items-center justify-center text-sm text-muted-foreground hover:text-foreground"
              >
                Fortsett uten SMS-verifisering
              </button>
            </div>
          </div>
        </FadeIn>
      </div>
    );
  }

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
            <div className="w-16 h-16 bg-brand/10 rounded-2xl flex items-center justify-center">
              <ShieldCheck className="w-8 h-8 text-brand" />
            </div>
          </div>
          <h1 className="mt-6 text-center text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {isRegister ? 'Registrer ny bruker' : 'Logg inn på din konto'}
          </h1>
            <p className="mt-2 text-center text-sm text-muted-foreground">
              {isRegister
                ? 'Opprett konto med e-post eller Google for å stemme og delta.'
                : 'Logg inn med e-post eller Google for å stemme og delta.'}
            </p>
            {!isRegister && hasExplicitNext ? (
              <p className="mt-2 text-center text-sm text-muted-foreground">
                Logg inn for å fortsette til{' '}
                <span className="font-medium text-foreground">{labelForLoginNext(nextPath)}</span>.
              </p>
            ) : null}
        </div>
      </FadeIn>

      <FadeIn delay={0.2} direction="up">
        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-card py-6 px-4 shadow-sm rounded-2xl sm:py-8 sm:rounded-3xl sm:px-10 border border-border">
            {error && <div className="mb-6 bg-destructive/10 border border-destructive/30 text-destructive px-4 py-3 rounded-xl text-sm">{error}</div>}

            <div className="space-y-3 mb-6">
              <button
                onClick={() => handleSocialLogin('google')}
                disabled={isLoading || (isRegister && !ageConfirmed)}
                className="w-full flex items-center justify-center gap-3 py-3 px-4 border border-border rounded-xl shadow-sm text-sm font-medium text-foreground bg-card hover:bg-muted/50 disabled:opacity-50 transition-colors"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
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
            </div>

            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-4 bg-card text-muted-foreground">eller med e-post</span>
              </div>
            </div>

            <form className="space-y-6" onSubmit={handleEmailAuth} noValidate>
              {isRegister && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="first-name" className="block text-sm font-medium text-foreground">
                      Fornavn
                    </label>
                    <div className="mt-1">
                      <input
                        id="first-name"
                        name="first-name"
                        type="text"
                        required
                        minLength={2}
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="appearance-none block w-full px-3 py-3 border border-border rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-brand/30 focus:border-brand sm:text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="last-name" className="block text-sm font-medium text-foreground">
                      Etternavn
                    </label>
                    <div className="mt-1">
                      <input
                        id="last-name"
                        name="last-name"
                        type="text"
                        required
                        minLength={2}
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="appearance-none block w-full px-3 py-3 border border-border rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-brand/30 focus:border-brand sm:text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-foreground">
                  E-post
                </label>
                <div className="mt-1">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                    aria-invalid={fieldErrors.email ? true : undefined}
                    aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                    className="appearance-none block w-full px-3 py-3 border border-border rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-brand/30 focus:border-brand sm:text-sm"
                  />
                  {fieldErrors.email ? (
                    <p id="email-error" className="mt-1 text-sm text-destructive" role="alert">
                      {fieldErrors.email}
                    </p>
                  ) : null}
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-foreground">
                  Passord
                </label>
                <div className="mt-1">
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }}
                    aria-invalid={fieldErrors.password ? true : undefined}
                    aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                    className="appearance-none block w-full px-3 py-3 border border-border rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-brand/30 focus:border-brand sm:text-sm"
                  />
                  {fieldErrors.password ? (
                    <p id="password-error" className="mt-1 text-sm text-destructive" role="alert">
                      {fieldErrors.password}
                    </p>
                  ) : null}
                </div>
                {!isRegister ? (
                  <p className="mt-2 text-right">
                    <Link
                      href={routes.glemtPassord}
                      className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:text-brand/80"
                    >
                      Glemt passord?
                    </Link>
                  </p>
                ) : null}
              </div>

              {isRegister ? (
                <CapWidgetField ref={capRef} action="signup" className="pt-1" />
              ) : null}

              {isRegister ? (
                <label className="flex gap-3 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 shrink-0 accent-brand"
                    checked={ageConfirmed}
                    onChange={(e) => setAgeConfirmed(e.target.checked)}
                    required
                  />
                  <span className="space-y-1">
                    <span className="block">Jeg bekrefter at jeg er 16 år eller eldre</span>
                    <span className="block text-xs text-muted-foreground">
                      Les vår <Link href={routes.personvern} className="underline hover:text-brand">personvernerklæring</Link>{' '}
                      og <Link href={routes.vilkar} className="underline hover:text-brand">brukervilkår</Link>.
                    </span>
                  </span>
                </label>
              ) : null}

              <div>
                <button
                  type="submit"
                  disabled={isLoading || (isRegister && !ageConfirmed)}
                  className="w-full flex justify-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-medium text-brand-foreground bg-brand hover:bg-brand/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand/30 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isLoading ? (
                    <span className="flex items-center">
                      <svg
                        className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      Vent litt …
                    </span>
                  ) : (
                    <span className="flex items-center">
                      {isRegister ? 'Registrer deg' : 'Logg inn'}
                      <ArrowRight className="ml-2 w-4 h-4" />
                    </span>
                  )}
                </button>
              </div>

              <div className="text-center mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsRegister(!isRegister);
                    setError('');
                    setAgeConfirmed(false);
                  }}
                  className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-brand hover:text-brand/80"
                >
                  {isRegister ? 'Har du allerede konto? Logg inn her' : 'Trenger du konto? Registrer deg'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}

