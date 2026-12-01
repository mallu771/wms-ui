import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import type { Role } from './api/types';
import { useAuth, useUser } from './auth/AuthContext';
import { canManageUsers, canViewDashboard } from './auth/permissions';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { MapPage } from './pages/MapPage';
import { ShuttlePage } from './pages/ShuttlePage';
import { UsersPage } from './pages/UsersPage';

// The chart library is only needed here, so it is loaded on demand.
const DashboardPage = lazy(() => import('./pages/DashboardPage'));

function Guard({ allow, children }: { allow: (role: Role) => boolean; children: ReactNode }) {
  if (allow(useUser().role)) return children;
  return <Alert severity="error">Your role does not have access to this page.</Alert>;
}

export function App() {
  const { user, restoring, restoreError, refreshUser } = useAuth();

  if (restoring) return <Box sx={{ p: 4 }}><CircularProgress aria-label="Restoring session" /></Box>;
  if (!user && restoreError) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="error" action={<Button color="inherit" onClick={() => void refreshUser()}>Retry</Button>}>{restoreError}</Alert>
      </Box>
    );
  }
  // The requested URL is kept, so signing in returns the user to that page.
  if (!user) return <LoginPage />;

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<MapPage />} />
        <Route path="shuttle" element={<ShuttlePage />} />
        <Route path="dashboard" element={<Guard allow={canViewDashboard}><Suspense fallback={<CircularProgress />}><DashboardPage /></Suspense></Guard>} />
        <Route path="users" element={<Guard allow={canManageUsers}><UsersPage /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
