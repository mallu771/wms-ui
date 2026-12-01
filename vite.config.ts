import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ command, mode }) => {
  // Shell variables win over .env files.
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const configured = env.API_BASE_URL || env.VITE_API_BASE_URL || env.REACT_APP_API_BASE_URL;
  if (command === 'build' && !configured) {
    console.warn('No API base URL set: this build will call http://127.0.0.1:8000');
  }
  const apiBaseUrl = (configured || 'http://127.0.0.1:8000').replace(/\/+$/, '');
  const server = {
    host: env.HOST || '127.0.0.1',
    port: Number(env.PORT) || 5173,
    strictPort: true,
  };
  return {
    plugins: [react()],
    define: { __API_BASE_URL__: JSON.stringify(apiBaseUrl) },
    server,
    preview: server,
  };
});
