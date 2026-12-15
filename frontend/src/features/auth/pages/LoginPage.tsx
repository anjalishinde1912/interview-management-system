import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router';
import { useAuth } from '@/shared/auth/useAuth';
import { FullPageMessage } from '@/shared/layout/FullPageMessage';
import { authApi } from '../api/auth-api';
import { Button, ErrorText, Input } from '../components/form';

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
    <FullPageMessage>
      <h1 className="text-2xl font-semibold text-foreground">Interview Visit Management</h1>
      <p>Sign in with your company account.</p>
      {error && <p className="text-sm text-destructive">{ERRORS[error] ?? 'Sign-in failed.'}</p>}

      {options.isLoading && <p>Loading…</p>}
      {options.isError && <p className="text-sm text-destructive">Can't reach the server. Try again shortly.</p>}

      {options.data?.sso && (
        <a
          href="/api/auth/login"
          className="inline-block rounded-md bg-primary px-4 py-2 text-primary-foreground hover:opacity-90"
        >
          Sign in with SSO
        </a>
      )}
      {options.data && !options.data.sso && !options.data.devLogin && (
        <p className="text-sm">Company sign-in is not set up yet. Contact your administrator.</p>
      )}
      {options.data?.devLogin && <DevLoginForm onSignedIn={signedIn} />}
    </FullPageMessage>
  );
}

function DevLoginForm({ onSignedIn }: { onSignedIn: ReturnType<typeof useAuth>['signedIn'] }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [position, setPosition] = useState('');
  const login = useMutation({ mutationFn: authApi.devLogin, onSuccess: onSignedIn });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ email, name, position: position || undefined });
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-md border border-dashed p-4 text-left">
      <p className="text-xs font-medium uppercase tracking-wide">Development sign-in</p>
      <Input className="w-full" type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Input className="w-full" required placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <Input
        className="w-full"
        placeholder="Position, e.g. Security Officer"
        value={position}
        onChange={(e) => setPosition(e.target.value)}
      />
      <p className="text-xs">
        Seeded positions: Security Officer, HR Executive, System Administrator.
      </p>
      <ErrorText error={login.error} />
      <Button type="submit" variant="primary" className="w-full" disabled={login.isPending}>
        {login.isPending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
