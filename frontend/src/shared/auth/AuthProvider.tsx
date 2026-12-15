import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { api, ApiError, onUnauthorized } from '@/shared/api/client';
import { socket } from '@/shared/socket/socket';
import { AuthContext, ME_QUERY_KEY, type AuthContextValue, type CurrentUser } from './auth-context';

async function fetchMe(): Promise<CurrentUser | null> {
  try {
    return await api.get<CurrentUser>('/auth/me');
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data: user = null, isLoading } = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: fetchMe,
    retry: false,
  });

  // Live updates only for users who can use the app.
  useEffect(() => {
    if (user?.role) socket.connect();
    else socket.disconnect();
  }, [user?.role]);

  // Any 401 (idle timeout, deactivated, signed out elsewhere) → back to the login page.
  useEffect(
    () =>
      onUnauthorized(() => {
        socket.disconnect();
        queryClient.setQueryData(ME_QUERY_KEY, null);
      }),
    [queryClient],
  );

  const signedIn = useCallback(
    (next: CurrentUser) => queryClient.setQueryData(ME_QUERY_KEY, next),
    [queryClient],
  );

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => undefined);
    socket.disconnect();
    queryClient.setQueryData(ME_QUERY_KEY, null);
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== ME_QUERY_KEY[0] });
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, isLoading, signedIn, logout }),
    [user, isLoading, signedIn, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
