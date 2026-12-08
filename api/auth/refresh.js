import { handleAuth } from '../../src/auth-api.mjs';
export default function handler(request, response) {
  return handleAuth(request, response, 'refresh');
}
