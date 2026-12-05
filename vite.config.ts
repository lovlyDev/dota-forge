import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { marketPricesMiddleware } from './server/market-prices.mjs';

export default defineConfig({
  base: './',
  plugins: [react(), {
    name: 'dota-forge-market-prices',
    configureServer(server) { server.middlewares.use(marketPricesMiddleware); },
    configurePreviewServer(server) { server.middlewares.use(marketPricesMiddleware); },
  }],
});
