import { createTheme } from '@mui/material/styles';

/** Cell colours. White text meets WCAG AA contrast on all three. */
export const stateColors = { free: '#2e7d32', occupied: '#c62828', transfer: '#37474f' };

export const theme = createTheme({
  palette: { primary: { main: '#1f4e79' }, background: { default: '#f4f6f8' } },
  shape: { borderRadius: 8 },
  typography: {
    h5: { fontWeight: 700 },
    h6: { fontWeight: 700 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: { MuiPaper: { defaultProps: { variant: 'outlined' } } },
});
