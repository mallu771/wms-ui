import { Box, Chip, LinearProgress, Paper, Typography } from '@mui/material';
import type { Shuttle } from '../api/types';
import { DataState } from '../components/DataState';
import { formatDateTime } from '../format';
import { usePolling } from '../hooks/usePolling';

const STATUS: Record<Shuttle['status'], { label: string; color: 'success' | 'info' | 'warning' | 'error' }> = {
  idle: { label: 'Idle', color: 'success' },
  charging: { label: 'Charging', color: 'info' },
  maintenance: { label: 'Maintenance', color: 'warning' },
  offline: { label: 'Offline', color: 'error' },
};

export function ShuttlePage() {
  const { data, error, updatedAt, refresh } = usePolling<Shuttle>('/shuttle/', 5_000);
  return (
    <>
      <Typography variant="h5" component="h1" gutterBottom>Shuttle status</Typography>
      <DataState hasData={Boolean(data)} error={error} updatedAt={updatedAt} onRetry={refresh} />
      {data && (
        <Paper sx={{ p: 3, maxWidth: 480 }}>
          <Typography color="text.secondary">Identifier</Typography>
          <Typography variant="h6" data-testid="shuttle-identifier" sx={{ mb: 2 }}>{data.identifier}</Typography>
          <Typography color="text.secondary">Status</Typography>
          <Box sx={{ mb: 2 }}>
            <Chip data-testid="shuttle-status" label={STATUS[data.status].label} color={STATUS[data.status].color} />
          </Box>
          <Typography color="text.secondary" id="battery-label">Battery</Typography>
          <Typography variant="h6" data-testid="shuttle-battery">{data.battery_percent}%</Typography>
          <LinearProgress variant="determinate" value={data.battery_percent} aria-labelledby="battery-label"
            color={data.battery_percent < 20 ? 'error' : 'primary'} sx={{ height: 10, borderRadius: 5, mb: 2 }} />
          <Typography variant="body2" color="text.secondary">
            Record last changed {formatDateTime(data.updated_at)}. Values are stored in the database; no hardware is connected.
          </Typography>
        </Paper>
      )}
    </>
  );
}
