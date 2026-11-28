/**
 * Top-level Netlify Function entrypoint for /api/* routes.
 * Shared logic lives in ../shared/ so functions/ stays strictly single-entrypoint.
 */

import { handleApiRequest } from '../shared/router.mjs';

export async function handler(event) {
  return handleApiRequest(event);
}
