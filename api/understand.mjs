// Vercel function for /api/understand. The same code serves it in `npm start` and Docker (server.mjs).
import { routes } from '../server.mjs';

export default function handler(req, res) {
  return routes.understand(req, res);
}
