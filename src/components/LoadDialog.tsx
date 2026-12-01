import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, MenuItem, Stack, TextField, useMediaQuery, useTheme } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { api, ApiError, type FieldErrors } from '../api/client';
import type { NewPallet, Pallet, WarehouseLocation } from '../api/types';

const EMPTY = { pallet_number: '', barcode: '', item_name: '', quantity: '' };
const MAX_QUANTITY = 100_000;

// Quick feedback only. The API applies the same rules and is the authority.
function validate(values: typeof EMPTY, location: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/.test(values.pallet_number.trim()))
    errors.pallet_number = 'Required. Up to 32 letters, numbers and hyphens.';
  if (!/^[A-Za-z0-9-]{4,64}$/.test(values.barcode.trim())) errors.barcode = 'Required. 4-64 letters, numbers or hyphens.';
  const name = values.item_name.trim();
  if (!name || name.length > 120) errors.item_name = 'Required. Up to 120 characters.';
  const quantity = values.quantity.trim();
  if (!/^\d+$/.test(quantity) || Number(quantity) < 1 || Number(quantity) > MAX_QUANTITY)
    errors.quantity = 'Enter a whole number from 1 to 100,000.';
  if (!location) errors.location = 'Choose a free storage location.';
  return errors;
}

interface Props {
  locations: WarehouseLocation[];
  initialLocation: string;
  onClose: () => void;
  onLoaded: (pallet: Pallet) => void;
  /** Called after a failure so the map catches up with the server. */
  onFailed: () => void;
}

export function LoadDialog({ locations, initialLocation, onClose, onLoaded, onFailed }: Props) {
  const [values, setValues] = useState(EMPTY);
  const [location, setLocation] = useState(initialLocation);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fullScreen = useMediaQuery(useTheme().breakpoints.down('sm'));

  const storage = locations.filter((item) => !item.is_transfer);
  const takenMeanwhile = Boolean(storage.find((item) => item.code === location)?.pallet);
  // Keep a just-taken choice in the list (disabled) so the user can see what happened.
  const options = storage.filter((item) => !item.pallet || item.code === location);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || takenMeanwhile) return;
    const found = validate(values, location);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    const body: NewPallet = {
      pallet_number: values.pallet_number.trim(),
      barcode: values.barcode.trim(),
      item_name: values.item_name.trim(),
      quantity: Number(values.quantity),
      location,
    };
    try {
      onLoaded(await api<Pallet>('/pallets/load/', { method: 'POST', body }));
    } catch (caught) {
      const error = caught instanceof ApiError ? caught : new ApiError('Something went wrong.', -1);
      setErrors(error.fieldErrors);
      setFailure(
        error.status === 0
          ? 'No reply from the server, so the result is unknown. Check the map before trying again.'
          : `Load failed. ${error.message}`,
      );
      setBusy(false);
      onFailed();
    }
  };

  const field = (name: keyof typeof EMPTY, label: string, extra: object = {}) => (
    <TextField
      label={label}
      value={values[name]}
      onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
      error={Boolean(errors[name])}
      helperText={errors[name]}
      required
      fullWidth
      autoComplete="off"
      {...extra}
    />
  );

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <form onSubmit={submit} noValidate>
        <DialogTitle>Load pallet</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            The pallet is made up at A1, then the shuttle moves it to the destination.
          </DialogContentText>
          {failure && <Alert severity="error" sx={{ mb: 2 }}>{failure}</Alert>}
          {takenMeanwhile && !busy && (
            <Alert severity="warning" sx={{ mb: 2 }}>{location} is now occupied. Choose another destination.</Alert>
          )}
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            {field('pallet_number', 'Pallet number', { autoFocus: true, slotProps: { htmlInput: { maxLength: 32 } } })}
            {field('barcode', 'Barcode', { slotProps: { htmlInput: { maxLength: 64 } } })}
            {field('item_name', 'Item name', { slotProps: { htmlInput: { maxLength: 120 } } })}
            {field('quantity', 'Quantity', { slotProps: { htmlInput: { inputMode: 'numeric' } } })}
            <TextField
              select label="Destination" required fullWidth value={location}
              onChange={(event) => setLocation(event.target.value)}
              error={Boolean(errors.location)} helperText={errors.location}
            >
              {options.map((item) => (
                <MenuItem key={item.code} value={item.code} disabled={Boolean(item.pallet)}>
                  {item.code}{item.pallet ? ' (occupied)' : ''}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={busy || takenMeanwhile}>
            {busy ? 'Loading…' : 'Submit load'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
