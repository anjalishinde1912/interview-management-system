import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router';
import { useAuth } from '@/shared/auth/useAuth';
import { FullPageMessage } from '@/shared/layout/FullPageMessage';
import { authApi } from '../api/auth-api';
import { Button, buttonClasses, ErrorText, Field, Input } from '@/shared/ui/form';
import { CalendarIcon, ClockIcon, MailIcon, ShieldIcon } from '@/shared/ui/icons';
import { Badge, LoadingState, Notice, Spinner } from '@/shared/ui/surface';

const ERRORS: Record<string, string> = {
  sso_not_configured: 'Company sign-in is not set up yet. Contact your administrator.',
  sso_failed: 'Sign-in with your company account failed. Please try again.',
  account_deactivated: 'Your account is deactivated. Contact HR or your administrator.',
};

/** Feature 01: SSO button, plus a development-only sign-in form when the API allows it. */
export function LoginPage() {
  const { user, isLoading, signedIn } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();
  const options = useQuery({ queryKey: ['auth', 'options'], queryFn: authApi.options });

  if (isLoading) return <FullPageMessage>Loading…</FullPageMessage>;
  if (user) {
    const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/';
    return <Navigate to={from} replace />;
  }

  const error = params.get('error');

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <BrandPanel />

      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2">
            <span className="flex size-11 items-center justify-center rounded-xl bg-brand-gradient font-heading font-extrabold text-white shadow-md shadow-primary/30 lg:hidden">
              IV
            </span>
            <h1 className="text-3xl font-extrabold">Welcome back</h1>
            <p className="text-muted-foreground">Sign in with your company account to continue.</p>
          </div>

          {error && <Notice tone="danger">{ERRORS[error] ?? 'Sign-in failed.'}</Notice>}

          {options.isLoading && <LoadingState label="Checking sign-in options…" />}
          {options.isError && <Notice tone="danger">Can't reach the server. Try again shortly.</Notice>}

          {options.data?.sso && (
            <a href="/api/auth/login" className={buttonClasses('primary', 'lg', 'w-full')}>
              <ShieldIcon className="size-5" />
              Sign in with company SSO
            </a>
          )}
          {options.data?.sso && options.data.devLogin && (
            <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>
          )}
          {options.data && !options.data.sso && !options.data.devLogin && (
            <Notice tone="warning">Company sign-in is not set up yet. Contact your administrator.</Notice>
          )}
          {options.data?.devLogin && <DevLoginForm onSignedIn={signedIn} />}

          <p className="text-center text-xs text-muted-foreground">
            Trouble signing in? Contact HR or your system administrator.
          </p>
        </div>
      </div>
    </div>
  );
}

const HIGHLIGHTS = [
  { icon: CalendarIcon, text: 'Schedule visits and interview rounds' },
  { icon: ShieldIcon, text: 'Check visitors in and out at the security desk' },
  { icon: ClockIcon, text: 'Track running interviews and follow-ups live' },
];

/** Left half of the sign-in screen (large screens only). */
function BrandPanel() {
  return (
    <div className="relative hidden overflow-hidden bg-brand-gradient p-12 text-white lg:flex lg:flex-col lg:justify-between">
      <div aria-hidden="true" className="absolute -right-24 -top-24 size-96 rounded-full bg-white/10 blur-2xl" />
      <div aria-hidden="true" className="absolute -bottom-32 -left-20 size-[26rem] rounded-full bg-[#5B0FFE]/30 blur-3xl" />

      <img src="https://coditas-brand-assets.web.app/logos/lite.png" alt="Coditas" className="relative h-9 w-fit" />

      <div className="relative max-w-lg space-y-6">
        <h2 className="text-5xl font-extrabold leading-[1.1]">Interview Visit Management</h2>
        <p className="text-lg text-white/85">Every candidate visit, from the front gate to the final round, in one place.</p>
        <ul className="space-y-3">
          {HIGHLIGHTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/25 backdrop-blur">
                <Icon className="size-[18px]" />
              </span>
              <span className="font-medium">{text}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-sm text-white/70">Clean code. Exceptional UX.</p>
    </div>
  );
}

type Step = 'email' | 'login' | 'signup';

const BUTTON_LABELS: Record<Step, [idle: string, busy: string]> = {
  email: ['Continue', 'Checking…'],
  login: ['Login', 'Logging in…'],
  signup: ['Sign up', 'Signing up…'],
};

/**
 * Development-only sign-in in two steps: enter the email first; an existing account
 * gets a Login step (email only), a new one gets a Sign up step (name and position).
 */
function DevLoginForm({ onSignedIn }: { onSignedIn: ReturnType<typeof useAuth>['signedIn'] }) {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [existingName, setExistingName] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [position, setPosition] = useState('');

  const check = useMutation({
    mutationFn: authApi.devLoginCheck,
    onSuccess: (result) => {
      setExistingName(result.name);
      setStep(result.exists ? 'login' : 'signup');
    },
  });
  const login = useMutation({ mutationFn: authApi.devLogin, onSuccess: onSignedIn });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step === 'email') check.mutate({ email });
    else if (step === 'login') login.mutate({ email });
    else login.mutate({ email, name, position: position || undefined });
  };

  const changeEmail = () => {
    setStep('email');
    check.reset();
    login.reset();
  };

  const busy = check.isPending || login.isPending;
  const [idleLabel, busyLabel] = BUTTON_LABELS[step];

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border bg-card p-6 shadow-lg shadow-primary/5">
      <div className="flex items-center justify-between">
        <p className="font-heading text-lg font-bold">{step === 'signup' ? 'Create your account' : 'Sign in'}</p>
        <Badge tone="warning">Development only</Badge>
      </div>

      {step === 'email' ? (
        <Field label="Work email">
          <Input
            className="w-full"
            type="email"
            required
            autoFocus
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
      ) : (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm">
          <span className="flex min-w-0 items-center gap-2">
            <MailIcon className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate font-medium">{email}</span>
          </span>
          <button type="button" className="text-xs font-semibold text-primary hover:underline" onClick={changeEmail}>
            Change
          </button>
        </div>
      )}

      {step === 'login' && (
        <p className="text-sm text-muted-foreground">
          Welcome back{existingName ? <>, <span className="font-semibold text-foreground">{existingName}</span></> : ''}.
        </p>
      )}

      {step === 'signup' && (
        <>
          <p className="text-sm text-muted-foreground">No account for this email yet. Add your details to create one.</p>
          <Field label="Full name" required>
            <Input className="w-full" required autoFocus autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Position" hint="Seeded positions: Security Officer, HR Executive, System Administrator.">
            <Input
              className="w-full"
              placeholder="e.g. Security Officer"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
            />
          </Field>
        </>
      )}

      <ErrorText error={check.error ?? login.error} />
      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
        {busy && <Spinner className="size-4 border-white/30 border-t-white" />}
        {busy ? busyLabel : idleLabel}
      </Button>
    </form>
  );
}
