// Endpoint serverless do Vercel: snapshot do feed AO VIVO oficial da F1.
// Ver api/_f1live.mjs para o porquê desta abordagem (Vercel-compatível, sem
// conexão persistente). Cache de borda curto (s-maxage) faz vários clientes
// compartilharem uma única captura por intervalo, protegendo o feed upstream.
// Segurança (2026-12): sem parâmetros — `?x=…` furava o cache de borda e cada
// chamada abria uma conexão nova com o feed da F1.
import { buildLiveResponse } from './_f1live.mjs'
import { hasUnexpectedQuery } from './_guard.mjs'

export default async function handler(req, res) {
  if (hasUnexpectedQuery(req.query)) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(400).json({ live: false, error: 'no parameters accepted', ts: Date.now() })
    return
  }
  try {
    const payload = await buildLiveResponse()
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    // Cache de borda CURTO: vários espectadores compartilham uma captura por
    // segundo (protege o feed da F1), mas ninguém recebe dado velho. Medido no
    // GP de Abu Dhabi 2026: com s-maxage=3 + stale-while-revalidate=10 a borda
    // servia quase sempre a cópia anterior (STALE, 4–5 s de idade) e o app
    // ficava ~8 s atrás da pista — empatando com a TV a cabo. Com 1 s + 1 s,
    // a idade cai para ≤ 2 s.
    res.setHeader('Cache-Control', 'public, s-maxage=1, stale-while-revalidate=1')
    res.status(200).json(payload)
  } catch {
    res.setHeader('Cache-Control', 'no-store')
    res.status(502).json({ live: false, error: 'live_failed', ts: Date.now() })
  }
}