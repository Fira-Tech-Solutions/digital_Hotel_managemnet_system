import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {createLogger, defineConfig} from 'vite';

const logger = createLogger();
const baseLoggerError = logger.error.bind(logger);
logger.error = (msg, options) => {
  // Client WebSocket drops on LAN (e.g. mobile sleep/Wi-Fi switch) emit EHOSTUNREACH/ECONNRESET on the client socket.
  if (
    msg.includes('ws proxy socket error') &&
    (msg.includes('EHOSTUNREACH') || msg.includes('ECONNRESET') || msg.includes('EPIPE'))
  ) {
    return;
  }
  baseLoggerError(msg, options);
};

export default defineConfig({
  customLogger: logger,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  server: {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    hmr: process.env.DISABLE_HMR !== 'true',
    // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
    allowedHosts: true,
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
      '/uploads': {
        target: process.env.VITE_API_URL || 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: process.env.VITE_API_URL || 'http://127.0.0.1:4000',
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
