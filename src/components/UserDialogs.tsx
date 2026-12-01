import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material';
import { useState, type FormEvent, type ReactNode } from 'react';
import { api, ApiError, type FieldErrors } from '../api/client';
import type { User } from '../api/types';

const PASSWORD_HINT = '12-128 characters, no spaces, not a common password.';

function passwordProblem(password: string) {
  return password.length < 12 || password.length > 128 || /\s/.test(password) ? PASSWORD_HINT : null;
}

interface FormDialogProps {
  title: string;
  submitLabel: string;
  children: (errors: FieldErrors) => ReactNode;
  validate: () => FieldErrors;
  onSubmit: () => Promise<void>;
  onClose: () => void;
}

function FormDialog({ title, submitLabel, children, validate, onSubmit, onClose }: FormDialogProps) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await onSubmit();
    } catch (caught) {
      if (caught instanceof ApiError) setErrors(caught.fieldErrors);
      setFailure(caught instanceof ApiError ? caught.message : 'Something went wrong.');
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit} noValidate>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
          {failure && <Alert severity="error" sx={{ mb: 2 }}>{failure}</Alert>}
          <Stack spacing={2} sx={{ pt: 1 }}>{children(errors)}</Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={busy}>{busy ? 'Saving…' : submitLabel}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function CreateUserDialog({ onClose, onDone }: { onClose: () => void; onDone: (message: string) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('technician');
  return (
    <FormDialog
      title="Create user" submitLabel="Create" onClose={onClose}
      validate={() => {
        const errors: FieldErrors = {};
        if (!/^[A-Za-z0-9_.-]{3,32}$/.test(username)) errors.username = '3-32 letters, numbers, dots, hyphens or underscores.';
        const problem = passwordProblem(password);
        if (problem) errors.password = problem;
        return errors;
      }}
      onSubmit={async () => {
        await api('/users/', { method: 'POST', body: { username, password, role } });
        onDone(`Created ${username}.`);
      }}
    >
      {(errors) => (
        <>
          <TextField label="Username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" autoFocus error={Boolean(errors.username)} helperText={errors.username} />
          <TextField label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" error={Boolean(errors.password)} helperText={errors.password ?? PASSWORD_HINT} />
          <TextField select label="Role" value={role} onChange={(e) => setRole(e.target.value)} error={Boolean(errors.role)} helperText={errors.role}>
            <MenuItem value="technician">Technician</MenuItem>
            <MenuItem value="auditor">Auditor</MenuItem>
          </TextField>
        </>
      )}
    </FormDialog>
  );
}

export function PasswordDialog({ target, isSelf, onClose, onDone }: { target: User; isSelf: boolean; onClose: () => void; onDone: (message: string) => void }) {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  return (
    <FormDialog
      title={`Set password for ${target.username}`} submitLabel="Set password" onClose={onClose}
      validate={() => {
        const errors: FieldErrors = {};
        const problem = passwordProblem(password);
        if (problem) errors.password = problem;
        if (repeat !== password) errors.repeat = 'Passwords do not match.';
        return errors;
      }}
      onSubmit={async () => {
        await api(`/users/${target.id}/password/`, { method: 'POST', body: { password } });
        onDone(`Password updated for ${target.username}. Their sessions have ended.`);
      }}
    >
      {(errors) => (
        <>
          <Alert severity="info">
            {isSelf ? 'You will be signed out and must use the new password.' : 'This signs the user out everywhere.'}
          </Alert>
          <TextField label="New password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus error={Boolean(errors.password)} helperText={errors.password ?? PASSWORD_HINT} />
          <TextField label="Repeat new password" type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" error={Boolean(errors.repeat)} helperText={errors.repeat} />
        </>
      )}
    </FormDialog>
  );
}
