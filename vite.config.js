import { defineConfig } from 'vite';

import { faqGateway } from './server/faqGateway.js';

export default defineConfig({
  plugins: [faqGateway()],
  server: {
    port: 3000,
    host: 'localhost',
  },
});
