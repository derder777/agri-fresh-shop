import { handleApiRequest } from '../server/app.mjs';

export default async function handler(req, res) {
  const host = req.headers.host || 'localhost';
  const url = new URL(req.url || '/', `http://${host}`);
  return handleApiRequest(req, res, url);
}