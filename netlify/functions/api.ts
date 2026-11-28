/**
 * Thin Netlify Function entrypoint for /api/* routes.
 * Shared logic lives in ../shared/ and ../../shared/ so functions/ has only this entrypoint.
 */

import { handleApiRequest } from '../shared/router';
import type { NetlifyEvent, NetlifyResponse } from '../shared/security';

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  return handleApiRequest(event);
}
