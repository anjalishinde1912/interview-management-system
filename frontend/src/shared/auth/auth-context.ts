import { createContext } from 'react';
import type { Role } from '@/shared/types/roles';

/** Shape of GET /api/auth/me (feature 01). */
export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  /** null = signed in but no role yet → "No access yet". */
  role: Role | null;
}

export interface AuthContextValue {
  user: CurrentUser | null;
  isLoading: boolean;
  /** Store the user returned by a sign-in call (dev login). */
  signedIn: (user: CurrentUser) => void;
  logout: () => Promise<void>;
}

export const ME_QUERY_KEY = ['auth', 'me'] as const;

export const AuthContext = createContext<AuthContextValue | null>(null);
