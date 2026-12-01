import CheckIcon from '@mui/icons-material/CheckCircleOutline';
import PalletIcon from '@mui/icons-material/Inventory2';
import TransferIcon from '@mui/icons-material/SwapVert';
import { Box, ButtonBase, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import type { WarehouseLocation } from '../api/types';
import { stateColors } from '../theme';

const COLUMNS = ['A', 'B', 'C', 'D', 'E'];
const ROWS = [1, 2, 3, 4, 5];

function describe(location: WarehouseLocation) {
  if (location.is_transfer) return { state: 'transfer', label: 'Transfer', icon: <TransferIcon /> } as const;
  if (location.pallet) return { state: 'occupied', label: 'Full', icon: <PalletIcon /> } as const;
  return { state: 'free', label: 'Free', icon: <CheckIcon /> } as const;
}

function accessibleName(location: WarehouseLocation) {
  if (location.is_transfer) return `${location.code}, transfer point`;
  if (location.pallet) return `${location.code}, occupied by pallet ${location.pallet.pallet_number}`;
  return `${location.code}, free`;
}

interface Props {
  locations: WarehouseLocation[];
  selected: string | null;
  onSelect: (code: string) => void;
}

export function WarehouseGrid({ locations, selected, onSelect }: Props) {
  const byCode = new Map(locations.map((location) => [location.code, location]));
  const header = (text: string | number) => (
    <Typography key={text} aria-hidden sx={{ alignSelf: 'center', textAlign: 'center', fontWeight: 700, color: 'text.secondary' }}>
      {text}
    </Typography>
  );

  return (
    <Box
      role="group"
      aria-label="Warehouse floor, columns A to E, rows 1 to 5"
      sx={{ display: 'grid', gridTemplateColumns: '18px repeat(5, minmax(0, 1fr))', gap: { xs: 0.5, sm: 1 }, maxWidth: 640 }}
    >
      <span />
      {COLUMNS.map(header)}
      {ROWS.flatMap((row) => [
        header(row),
        ...COLUMNS.map((column) => {
          const location = byCode.get(`${column}${row}`);
          if (!location) return <span key={`${column}${row}`} />;
          const { state, label, icon } = describe(location);
          const isSelected = selected === location.code;
          return (
            <ButtonBase
              key={location.code}
              data-testid={`cell-${location.code}`}
              data-state={state}
              aria-label={accessibleName(location)}
              aria-pressed={isSelected}
              onClick={() => onSelect(location.code)}
              sx={{
                aspectRatio: '1 / 1', minWidth: 0, p: 0.5, borderRadius: 1.5, flexDirection: 'column',
                color: '#fff', bgcolor: stateColors[state],
                // Borders give a second, non-colour cue: dashed = transfer, thick inner = occupied.
                border: state === 'transfer' ? '3px dashed #cfd8dc' : state === 'occupied' ? '3px double #fff' : '3px solid transparent',
                outline: isSelected ? '4px solid #ffb300' : 'none', outlineOffset: 1,
                '&.Mui-focusVisible': { outline: '4px solid #1565c0' },
              }}
            >
              <CellText strong>{location.code}</CellText>
              <Box aria-hidden sx={{ display: 'flex', '& svg': { fontSize: { xs: 18, sm: 24 } } }}>{icon}</Box>
              <CellText>{label}</CellText>
              {location.pallet && (
                <Box sx={{ display: { xs: 'none', sm: 'block' }, width: '100%' }}>
                  <CellText>{location.pallet.pallet_number}</CellText>
                </Box>
              )}
            </ButtonBase>
          );
        }),
      ])}
    </Box>
  );
}

function CellText({ children, strong }: { children: ReactNode; strong?: boolean }) {
  return (
    <Typography component="span" noWrap sx={{ maxWidth: '100%', fontSize: { xs: 11, sm: 13 }, fontWeight: strong ? 800 : 500, lineHeight: 1.3 }}>
      {children}
    </Typography>
  );
}

export function Legend() {
  const items = [
    { color: stateColors.free, icon: <CheckIcon />, text: 'Free storage (green)' },
    { color: stateColors.occupied, icon: <PalletIcon />, text: 'Full: occupied storage (red)' },
    { color: stateColors.transfer, icon: <TransferIcon />, text: 'Transfer point A1 (dashed)' },
  ];
  return (
    <Box component="ul" aria-label="Legend" sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, p: 0, my: 2, listStyle: 'none' }}>
      {items.map((item) => (
        <Box component="li" key={item.text} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box aria-hidden sx={{ bgcolor: item.color, color: '#fff', borderRadius: 1, p: 0.25, display: 'flex', '& svg': { fontSize: 18 } }}>
            {item.icon}
          </Box>
          <Typography variant="body2">{item.text}</Typography>
        </Box>
      ))}
    </Box>
  );
}
