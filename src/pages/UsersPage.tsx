import { Alert, Box, Button, Chip, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { Role, User } from '../api/types';
import { useAuth, useUser } from '../auth/AuthContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataState } from '../components/DataState';
import { CreateUserDialog, PasswordDialog } from '../components/UserDialogs';

type Pending =
  | { kind: 'create' }
  | { kind: 'password'; user: User }
  | { kind: 'role'; user: User; role: Role }
  | { kind: 'remove'; user: User }
  | null;

export function UsersPage() {
  const me = useUser();
  const { endSession } = useAuth();
  const [users, setUsers] = useState<User[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [message, setMessage] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);

  const reload = useCallback(async () => {
    try {
      setUsers(await api<User[]>('/users/'));
      setUpdatedAt(new Date());
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.message : 'Could not load users.');
    }
  }, []);

  useEffect(() => void reload(), [reload]);

  const finish = (text: string) => {
    setPending(null);
    setMessage({ severity: 'success', text });
    void reload();
  };

  const update = async (user: User, body: Partial<Pick<User, 'role' | 'is_active'>>, text: string) => {
    await api(`/users/${user.id}/`, { method: 'PATCH', body });
    finish(text);
  };

  const restore = async (user: User) => {
    try {
      await update(user, { is_active: true }, `Restored access for ${user.username}.`);
    } catch (error) {
      setMessage({ severity: 'error', text: error instanceof ApiError ? error.message : 'Could not restore access.' });
    }
  };

  return (
    <>
      <Stack direction="row" sx={{ mb: 2, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h5" component="h1">Users</Typography>
        <Button variant="contained" onClick={() => setPending({ kind: 'create' })}>Create user</Button>
      </Stack>
      {message && <Alert severity={message.severity} sx={{ mb: 2 }} onClose={() => setMessage(null)}>{message.text}</Alert>}
      <DataState hasData={Boolean(users)} error={loadError} updatedAt={updatedAt} onRetry={() => void reload()} />

      <Stack component="ul" spacing={1} sx={{ p: 0, m: 0, listStyle: 'none' }}>
        {users?.map((user) => {
          const isAdmin = user.role === 'admin';
          const isSelf = user.id === me.id;
          return (
            <Paper component="li" key={user.id} data-testid={`user-row-${user.username}`} sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
              <Box sx={{ flex: '1 1 180px', minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{user.username}{isSelf ? ' (you)' : ''}</Typography>
                <Chip size="small" label={user.is_active ? 'Active' : 'Access removed'} color={user.is_active ? 'success' : 'default'} />
              </Box>
              {isAdmin ? (
                <Typography sx={{ width: 160 }}>Admin</Typography>
              ) : (
                <TextField select size="small" label="Role" value={user.role} sx={{ width: 160 }}
                  onChange={(e) => setPending({ kind: 'role', user, role: e.target.value as Role })}>
                  <MenuItem value="technician">Technician</MenuItem>
                  <MenuItem value="auditor">Auditor</MenuItem>
                </TextField>
              )}
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                {(!isAdmin || isSelf) && <Button variant="outlined" onClick={() => setPending({ kind: 'password', user })}>Set password</Button>}
                {!isAdmin && (user.is_active
                  ? <Button color="error" onClick={() => setPending({ kind: 'remove', user })}>Remove access</Button>
                  : <Button onClick={() => void restore(user)}>Restore access</Button>)}
              </Stack>
            </Paper>
          );
        })}
      </Stack>

      {pending?.kind === 'create' && <CreateUserDialog onClose={() => setPending(null)} onDone={finish} />}
      {pending?.kind === 'password' && (
        <PasswordDialog
          target={pending.user} isSelf={pending.user.id === me.id} onClose={() => setPending(null)}
          onDone={(text) => (pending.user.id === me.id ? endSession('Password updated. Sign in with the new password.') : finish(text))}
        />
      )}
      {pending?.kind === 'role' && (
        <ConfirmDialog title="Change role?" confirmLabel="Change role" onClose={() => setPending(null)}
          onConfirm={() => update(pending.user, { role: pending.role }, `${pending.user.username} is now ${pending.role}.`)}>
          <Typography>{pending.user.username} will become <strong>{pending.role}</strong>. Their permissions change immediately.</Typography>
        </ConfirmDialog>
      )}
      {pending?.kind === 'remove' && (
        <ConfirmDialog title="Remove access?" confirmLabel="Remove access" onClose={() => setPending(null)}
          onConfirm={() => update(pending.user, { is_active: false }, `Removed access for ${pending.user.username}.`)}>
          <Typography>{pending.user.username} will be signed out and unable to sign in. Their past stock movements are kept, and you can restore access later.</Typography>
        </ConfirmDialog>
      )}
    </>
  );
}
