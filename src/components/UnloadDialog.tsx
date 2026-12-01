import { Alert, Typography } from '@mui/material';
import { api } from '../api/client';
import type { Pallet, WarehouseLocation } from '../api/types';
import { ConfirmDialog } from './ConfirmDialog';

interface Props {
  /** The pallet exactly as it was when the user chose Unload. */
  pallet: Pallet;
  /** The same location in the latest poll. */
  live: WarehouseLocation | undefined;
  onClose: () => void;
  onUnloaded: (pallet: Pallet) => void;
  onFailed: () => void;
}

export function UnloadDialog({ pallet, live, onClose, onUnloaded, onFailed }: Props) {
  const changed = live?.pallet?.id !== pallet.id;

  const confirm = async () => {
    try {
      onUnloaded(
        await api<Pallet>('/pallets/unload/', {
          method: 'POST',
          body: { location: pallet.location, pallet_id: pallet.id },
        }),
      );
    } catch (error) {
      onFailed();
      throw error;
    }
  };

  return (
    <ConfirmDialog
      title={`Unload ${pallet.location}?`}
      confirmLabel="Confirm unload"
      confirmDisabled={changed}
      onConfirm={confirm}
      onClose={onClose}
    >
      {changed && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {pallet.location} has changed since you opened this. Close and review the location.
        </Alert>
      )}
      <Typography>
        Pallet <strong>{pallet.pallet_number}</strong> ({pallet.quantity.toLocaleString()} × {pallet.item_name}) will
        return to A1 and leave warehouse stock. This cannot be undone.
      </Typography>
    </ConfirmDialog>
  );
}
