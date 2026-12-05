// Endpoint serverless do Vercel: saúde das fontes (ROADMAP 7.3).
// Ver api/_health.mjs para a lógica de probe compartilhada (também usada pelo
// plugin do Vite em dev). Cache de borda curto: vários visitantes da /status
// compartilham uma única rodada de probes por ~30s, sem martelar as fontes.
// Segurança (2026-12): sem parâmetros — `?x=…` furava o cache e cada chamada
// disparava 7 requisições a terceiros.
import { buildHealthResponse } from './_health.mjs'
import { hasUnexpectedQuery } from './_guard.mjs'

export default async function handler(req, res) {
  if (hasUnexpectedQuery(req.query)) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(400).json({ error: 'no parameters accepted' })
    return
  }
  try {
    const payload = await buildHealthResponse()
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60')
    res.status(200).json(payload)
  } catch {
    res.setHeader('Cache-Control', 'no-store')
    res.status(502).json({ overall: 'down', error: 'health_failed', ts: Date.now() })
  }
}