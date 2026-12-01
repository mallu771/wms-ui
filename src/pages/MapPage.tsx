import AddIcon from '@mui/icons-material/Add';
import { Alert, Box, Button, Snackbar, Stack, Typography } from '@mui/material';
import { useRef, useState } from 'react';
import type { Pallet, Warehouse, WarehouseLocation } from '../api/types';
import { useUser } from '../auth/AuthContext';
import { canMoveStock } from '../auth/permissions';
import { DataState } from '../components/DataState';
import { LoadDialog } from '../components/LoadDialog';
import { LocationDetails } from '../components/LocationDetails';
import { UnloadDialog } from '../components/UnloadDialog';
import { Legend, WarehouseGrid } from '../components/WarehouseGrid';
import { usePolling } from '../hooks/usePolling';

export function MapPage() {
  const canMove = canMoveStock(useUser().role);
  const { data, error, updatedAt, refresh } = usePolling<Warehouse>('/warehouse/');
  const [selected, setSelected] = useState<string | null>(null);
  /** null = closed, '' = open with no destination chosen. */
  const [loadAt, setLoadAt] = useState<string | null>(null);
  const [unloading, setUnloading] = useState<Pallet | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const detailsRef = useRef<HTMLDivElement>(null);

  const locations = data?.locations ?? [];
  const find = (code: string | null) => locations.find((location) => location.code === code);

  const select = (code: string) => {
    setSelected(code);
    // On small screens the details sit under the map, so bring them into view.
    if (window.matchMedia('(max-width: 899px)').matches) {
      requestAnimationFrame(() => detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    }
  };

  const done = (message: string, code: string) => {
    setLoadAt(null);
    setUnloading(null);
    setSelected(code);
    setSuccess(message);
    refresh();
  };

  return (
    <>
      <Stack direction="row" spacing={2} useFlexGap sx={{ mb: 2, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h5" component="h1">Warehouse map</Typography>
          {data && (
            <Typography color="text.secondary" data-testid="map-summary">
              {data.summary.occupied} occupied · {data.summary.free} free of {data.summary.capacity}
            </Typography>
          )}
        </Box>
        {canMove && data && (
          <Button variant="contained" startIcon={<AddIcon />} disabled={data.summary.free === 0} onClick={() => setLoadAt('')}>
            Load
          </Button>
        )}
      </Stack>

      <DataState hasData={Boolean(data)} error={error} updatedAt={updatedAt} onRetry={refresh} />
      {canMove && data?.summary.free === 0 && (
        <Alert severity="info" sx={{ mb: 2 }}>The warehouse is full. Unload a pallet before loading another.</Alert>
      )}

      {data && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 640px) minmax(260px, 1fr)' }, gap: 3, alignItems: 'start' }}>
          <Box>
            <WarehouseGrid locations={locations} selected={selected} onSelect={select} />
            <Legend />
            <Typography variant="body2" color="text.secondary">
              Updates automatically. Last checked {updatedAt?.toLocaleTimeString()}.
            </Typography>
          </Box>
          <Box ref={detailsRef}>
            <LocationDetails
              location={find(selected) ?? null}
              canMove={canMove}
              onLoad={setLoadAt}
              onUnload={(location: WarehouseLocation) => setUnloading(location.pallet)}
            />
          </Box>
        </Box>
      )}

      {canMove && loadAt !== null && (
        <LoadDialog
          locations={locations}
          initialLocation={loadAt}
          onClose={() => setLoadAt(null)}
          onLoaded={(pallet) => done(`Loaded pallet ${pallet.pallet_number} to ${pallet.location}.`, pallet.location)}
          onFailed={refresh}
        />
      )}
      {canMove && unloading && (
        <UnloadDialog
          pallet={unloading}
          live={find(unloading.location)}
          onClose={() => setUnloading(null)}
          onUnloaded={(pallet) => done(`Unloaded pallet ${pallet.pallet_number} from ${pallet.location}.`, pallet.location)}
          onFailed={refresh}
        />
      )}

      <Snackbar open={success !== null} autoHideDuration={6000} onClose={(_, reason) => reason !== 'clickaway' && setSuccess(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" onClose={() => setSuccess(null)}>{success}</Alert>
      </Snackbar>
    </>
  );
}
