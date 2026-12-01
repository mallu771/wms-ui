import LogoutIcon from '@mui/icons-material/Logout';
import { AppBar, Box, Button, Chip, Container, IconButton, Toolbar, Typography } from '@mui/material';
import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth, useUser } from '../auth/AuthContext';
import { canManageUsers, canViewDashboard } from '../auth/permissions';

export function AppLayout() {
  const user = useUser();
  const { logout, refreshUser } = useAuth();
  const { pathname } = useLocation();

  // Picks up a role change made by an admin the next time the user navigates.
  useEffect(() => void refreshUser(), [pathname, refreshUser]);

  const links = [
    { to: '/', label: 'Map', show: true },
    { to: '/shuttle', label: 'Shuttle', show: true },
    { to: '/dashboard', label: 'Dashboard', show: canViewDashboard(user.role) },
    { to: '/users', label: 'Users', show: canManageUsers(user.role) },
  ].filter((link) => link.show);

  return (
    <>
      <AppBar position="static" elevation={0}>
        <Toolbar sx={{ gap: 1 }}>
          <Typography variant="h6" component="div" noWrap sx={{ flexGrow: 1 }}>Warehouse</Typography>
          <Box sx={{ textAlign: 'right', minWidth: 0, display: { xs: 'none', sm: 'block' } }}>
            <Typography variant="body2" noWrap data-testid="current-user" sx={{ maxWidth: 240 }}>
              {user.username}
            </Typography>
          </Box>
          <Chip size="small" label={user.role} data-testid="current-role" sx={{ bgcolor: '#fff', textTransform: 'capitalize' }} />
          {/* Icon only on phones, so the header stays on one line. */}
          <IconButton color="inherit" aria-label="Sign out" onClick={() => void logout()} sx={{ display: { sm: 'none' } }}>
            <LogoutIcon />
          </IconButton>
          <Button color="inherit" onClick={() => void logout()} startIcon={<LogoutIcon />} sx={{ display: { xs: 'none', sm: 'inline-flex' }, whiteSpace: 'nowrap' }}>
            Sign out
          </Button>
        </Toolbar>
        <Box component="nav" aria-label="Main" sx={{ display: 'flex', px: 1, overflowX: 'auto' }}>
          {links.map((link) => (
            <Button
              key={link.to} component={NavLink} to={link.to} end color="inherit"
              sx={{ minWidth: 'auto', px: { xs: 1.5, sm: 2 }, py: 1, borderRadius: 0, borderBottom: '3px solid transparent', '&.active': { borderBottomColor: '#ffb300' } }}
            >
              {link.label}
            </Button>
          ))}
        </Box>
      </AppBar>
      <Container component="main" maxWidth="lg" sx={{ py: 3, px: { xs: 1.5, sm: 3 } }}>
        <Outlet />
      </Container>
    </>
  );
}
