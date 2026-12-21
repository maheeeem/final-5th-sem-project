import { preview } from 'vite';

// Hosting providers supply PORT. The local default is 4173.
const port = Number(process.env.PORT || 4173);
await preview({
  preview: { host: '0.0.0.0', port, strictPort: true }
});
