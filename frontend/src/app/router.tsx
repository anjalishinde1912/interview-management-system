import { createBrowserRouter, Navigate } from 'react-router';
import { AdminRoleMappingsPage } from '@/features/auth/pages/AdminRoleMappingsPage';
import { AdminUsersPage } from '@/features/auth/pages/AdminUsersPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { NoAccessPage } from '@/features/auth/pages/NoAccessPage';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { RequireAuth } from '@/shared/auth/RequireAuth';
import { AppLayout } from '@/shared/layout/AppLayout';
import { NotFoundPage } from '@/shared/layout/NotFoundPage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/no-access', element: <NoAccessPage /> },
  {
    // Signed in AND has a role. Wrap feature routes in <RequireAuth roles={[...]} /> to restrict further.
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          { path: 'dashboard', element: <DashboardPage /> },
          {
            element: <RequireAuth roles={['ADMIN']} />,
            children: [
              { path: 'admin/users', element: <AdminUsersPage /> },
              { path: 'admin/role-mappings', element: <AdminRoleMappingsPage /> },
            ],
          },
          // Add feature routes here as they are built (see docs/features/README.md build order), e.g.
          // { element: <RequireAuth roles={['HR', 'ADMIN']} />, children: [{ path: 'candidates', element: <CandidatesPage /> }] },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
