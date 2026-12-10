import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// @ts-ignore The API uses Node's built-in server and is imported only by Vite's Node process.
import { handleApiRequest } from './server.mjs';

function apiPlugin() {
  const middleware = (server: { middlewares: { use: (handler: (request: any, response: any, next: () => void) => void) => void } }) => {
    server.middlewares.use((request, response, next) => {
      if (!request.url?.startsWith('/api/')) return next();
      void handleApiRequest(request, response).catch(() => {
        if (!response.headersSent) response.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
        response.end(JSON.stringify({ error: 'Noe gikk galt på serveren.' }));
      });
    });
  };
  return {
    name: 'hamartech-local-api',
    configureServer: middleware,
    configurePreviewServer: middleware,
  };
}

export default defineConfig({
  plugins: [react(), apiPlugin()],
  base: './',
  server: { open: true, host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
