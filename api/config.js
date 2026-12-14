import { send, CATEGORIES, STATUSES } from '../lib/http.js';

export default function handler(req, res) {
  return send(res, 200, {
    requiresPostPassword: Boolean(process.env.POST_PASSWORD),
    storageReady: Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID),
    categories: CATEGORIES,
    statuses: STATUSES,
  });
}
