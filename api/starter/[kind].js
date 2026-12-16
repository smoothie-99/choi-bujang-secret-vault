// Shared packaging starter; neither route implements an external service.
export default function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  const kind = request.query?.kind;
  if (kind === 'ai') return response.status(501).json({ error: 'AI_PROXY_NOT_IMPLEMENTED' });
  if (kind === 'threat-intel') return response.status(501).json({ error: 'THREAT_INTEL_NOT_IMPLEMENTED' });
  return response.status(404).json({ error: 'NOT_FOUND' });
}
