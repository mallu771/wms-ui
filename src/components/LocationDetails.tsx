import { Box, Button, Paper, Typography } from '@mui/material';
import type { WarehouseLocation } from '../api/types';
import { formatDateTime } from '../format';

interface Props {
  location: WarehouseLocation | null;
  canMove: boolean;
  onLoad: (code: string) => void;
  onUnload: (location: WarehouseLocation) => void;
}

export function LocationDetails({ location, canMove, onLoad, onUnload }: Props) {
  return (
    <Paper component="section" aria-label="Location details" sx={{ p: 2 }}>
      {!location ? (
        <Typography color="text.secondary">Select a location on the map to see its details.</Typography>
      ) : (
        <>
          <Typography variant="h6" component="h2" gutterBottom>Location {location.code}</Typography>
          {location.is_transfer && (
            <Typography>Transfer point. Pallets enter and leave the warehouse here. Nothing is stored at A1.</Typography>
          )}
          {!location.is_transfer && !location.pallet && (
            <>
              <Typography sx={{ mb: 2 }}>This storage location is free.</Typography>
              {canMove && <Button variant="contained" onClick={() => onLoad(location.code)}>Load pallet here</Button>}
            </>
          )}
          {location.pallet && (
            <>
              <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 1, m: 0, mb: 2, '& dt': { color: 'text.secondary' }, '& dd': { m: 0, fontWeight: 600, overflowWrap: 'anywhere' } }}>
                <dt>Pallet number</dt><dd>{location.pallet.pallet_number}</dd>
                <dt>Barcode</dt><dd>{location.pallet.barcode}</dd>
                <dt>Item</dt><dd>{location.pallet.item_name}</dd>
                <dt>Quantity</dt><dd>{location.pallet.quantity.toLocaleString()}</dd>
                <dt>Loaded</dt><dd>{formatDateTime(location.pallet.loaded_at)}</dd>
                <dt>Loaded by</dt><dd>{location.pallet.loaded_by}</dd>
              </Box>
              {canMove && <Button variant="contained" color="error" onClick={() => onUnload(location)}>Unload pallet</Button>}
            </>
          )}
        </>
      )}
    </Paper>
  );
}
