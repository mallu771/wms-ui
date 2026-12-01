import { Box, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Dashboard } from '../api/types';
import { DataState } from '../components/DataState';
import { formatDateTime, formatDay } from '../format';
import { usePolling } from '../hooks/usePolling';
import { stateColors } from '../theme';

export default function DashboardPage() {
  const { data, error, updatedAt, refresh } = usePolling<Dashboard>('/dashboard/', 5_000);
  const [query, setQuery] = useState('');

  const needle = query.trim().toLowerCase();
  const pallets = (data?.pallets ?? []).filter((p) =>
    [p.pallet_number, p.barcode, p.item_name, p.location].some((value) => value.toLowerCase().includes(needle)),
  );
  const chart = (data?.history ?? []).map((day) => ({
    ...day,
    label: day.is_partial ? 'Today' : formatDay(day.date),
  }));

  return (
    <>
      <Typography variant="h5" component="h1" gutterBottom>Auditor dashboard</Typography>
      <DataState hasData={Boolean(data)} error={error} updatedAt={updatedAt} onRetry={refresh} />
      {data && (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2, mb: 3 }}>
            <Stat id="stat-occupied" label="Occupied locations" value={data.current.occupied} />
            <Stat id="stat-free" label="Free locations" value={data.current.free} />
            <Stat id="stat-utilisation" label="Utilisation" value={`${Math.round((data.current.occupied / data.current.capacity) * 100)}%`} note={`of ${data.current.capacity} storage locations`} />
            <Stat id="stat-units" label="Units in stock" value={data.current.total_units.toLocaleString()} />
          </Box>

          <Paper component="section" sx={{ p: 2, mb: 3 }}>
            <Typography variant="h6" component="h2">Occupancy, last 7 days</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Past days show pallets in stock at the end of the day ({data.time_zone}). Today shows the count right now.
            </Typography>
            <Box sx={{ height: 300 }} role="img" aria-label="Stacked bar chart of occupied and free storage locations. The table below lists the same values.">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ left: -24, right: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, data.current.capacity]} ticks={[0, 6, 12, 18, 24]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="occupied" name="Occupied" stackId="floor" fill={stateColors.occupied} isAnimationActive={false}>
                    <LabelList dataKey="occupied" position="center" fill="#fff" fontSize={12} />
                  </Bar>
                  <Bar dataKey="free" name="Free" stackId="floor" fill={stateColors.free} isAnimationActive={false}>
                    <LabelList dataKey="free" position="center" fill="#fff" fontSize={12} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
            <ScrollTable label="Daily occupancy" headings={['Date', 'Occupied', 'Free']}>
              {data.history.map((day) => (
                <TableRow key={day.date} data-testid="history-row">
                  <TableCell>{formatDay(day.date)}{day.is_partial ? ' (today, so far)' : ''}</TableCell>
                  <TableCell>{day.occupied}</TableCell>
                  <TableCell>{day.free}</TableCell>
                </TableRow>
              ))}
            </ScrollTable>
          </Paper>

          <Paper component="section" sx={{ p: 2, mb: 3 }}>
            <Typography variant="h6" component="h2" gutterBottom>Pallets in stock</Typography>
            <TextField size="small" label="Search pallet, barcode, item or location" value={query} onChange={(e) => setQuery(e.target.value)} sx={{ my: 1, width: '100%', maxWidth: 420 }} />
            <ScrollTable label="Pallets in stock" headings={['Location', 'Pallet', 'Barcode', 'Item', 'Quantity', 'Loaded', 'By']}>
              {pallets.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{p.location}</TableCell><TableCell>{p.pallet_number}</TableCell><TableCell>{p.barcode}</TableCell>
                  <TableCell>{p.item_name}</TableCell><TableCell>{p.quantity.toLocaleString()}</TableCell>
                  <TableCell>{formatDateTime(p.loaded_at)}</TableCell><TableCell>{p.loaded_by}</TableCell>
                </TableRow>
              ))}
            </ScrollTable>
            {pallets.length === 0 && <Typography sx={{ pt: 2 }} color="text.secondary">No pallets match.</Typography>}
          </Paper>

          <Paper component="section" sx={{ p: 2 }}>
            <Typography variant="h6" component="h2" gutterBottom>Recent movements</Typography>
            <ScrollTable label="Recent movements" headings={['When', 'Action', 'Pallet', 'Item', 'Location', 'By']}>
              {data.recent_movements.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>{formatDateTime(m.at)}</TableCell><TableCell>{m.type === 'load' ? 'Load' : 'Unload'}</TableCell>
                  <TableCell>{m.pallet_number}</TableCell><TableCell>{m.item_name}</TableCell>
                  <TableCell>{m.location}</TableCell><TableCell>{m.by}</TableCell>
                </TableRow>
              ))}
            </ScrollTable>
            <Typography variant="body2" color="text.secondary" sx={{ pt: 2 }}>
              Floor: 5 × 5 grid, {data.current.capacity} single-pallet storage locations and transfer point A1.
            </Typography>
          </Paper>
        </>
      )}
    </>
  );
}

function Stat({ id, label, value, note }: { id: string; label: string; value: string | number; note?: string }) {
  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h4" component="p" data-testid={id}>{value}</Typography>
      {note && <Typography variant="caption" color="text.secondary">{note}</Typography>}
    </Paper>
  );
}

/** Wide tables scroll inside their own box, so the page never scrolls sideways on phones. */
function ScrollTable({ label, headings, children }: { label: string; headings: string[]; children: React.ReactNode }) {
  return (
    <TableContainer tabIndex={0} sx={{ maxWidth: '100%' }}>
      <Table size="small" aria-label={label}>
        <TableHead><TableRow>{headings.map((h) => <TableCell key={h} sx={{ fontWeight: 700 }}>{h}</TableCell>)}</TableRow></TableHead>
        <TableBody sx={{ '& td': { whiteSpace: 'nowrap' } }}>{children}</TableBody>
      </Table>
    </TableContainer>
  );
}
