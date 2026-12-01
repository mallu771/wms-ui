import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';

interface Props {
  hasData: boolean;
  error: string | null;
  updatedAt: Date | null;
  onRetry: () => void;
}

/** Loading, failure and stale-data messaging shared by the polled pages. */
export function DataState({ hasData, error, updatedAt, onRetry }: Props) {
  if (error) {
    return (
      <Alert
        severity={hasData ? 'warning' : 'error'}
        sx={{ mb: 2 }}
        action={<Button color="inherit" onClick={onRetry}>Retry</Button>}
      >
        {hasData
          ? `${error} Showing data from ${updatedAt?.toLocaleTimeString()}, which may be out of date.`
          : error}
      </Alert>
    );
  }
  if (!hasData) {
    return (
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', py: 4 }} role="status">
        <CircularProgress size={24} />
        <Typography>Loading…</Typography>
      </Box>
    );
  }
  return null;
}
