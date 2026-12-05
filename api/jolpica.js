// Vercel serverless proxy + edge cache for api.jolpi.ca (Ergast/Jolpica).
//
// Why: the SPA hits Jolpica directly from the browser, so every visitor pays
// Jolpica's full latency and, when Jolpica is slow/down, the app degrades to the
// incompatible f1api.dev data (different round numbering, sponsor-prefixed race
// names). Routing through this proxy turns Vercel's edge into a self-refreshing
// cache of COHERENT Jolpica data: the first request per path warms the edge and
// every later request worldwide is served in ~tens of ms. stale-while-revalidate
// means that even if Jolpica goes down, the edge keeps serving the last good copy
// for up to a day while it revalidates in the background.
//
// Segurança (2026-12): só aceita a forma canônica dos caminhos que o app usa
// (api/_guard.mjs) e nenhum parâmetro além de `path` — senão uma query
// aleatória furava o cache de borda e cada chamada batia na Jolpica.
import { canonicalJolpicaPath, hasUnexpectedQuery } from './_guard.mjs'

export default async function handler(req, res) {
  const path = canonicalJolpicaPath(String(req.query.path ?? ''))
  if (!path || hasUnexpectedQuery(req.query, ['path'])) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(400).json({ error: 'invalid path' })
    return
  }

  try {
    const upstream = await fetch(`https://api.jolpi.ca/ergast/f1/${path}`, {
      headers: { 'User-Agent': 'f1-pitwall/1.0 (+vercel)' },
      signal: AbortSignal.timeout(12000),
    })
    const body = await upstream.text()
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    // 2 min fresh + 1 dia stale-while-revalidate: a borda converge rápido para o
    // dado novo nos fins de semana de corrida (sem martelar a Jolpica) e, se ela
    // cair, ainda serve a última cópia coerente por até um dia. Erros do
    // upstream NÃO são guardados (senão um 5xx/429 ficaria preso na borda).
    res.setHeader('Cache-Control', upstream.ok
      ? 'public, s-maxage=120, stale-while-revalidate=86400'
      : 'no-store')
    res.status(upstream.status).send(body)
  } catch {
    res.setHeader('Cache-Control', 'no-store')
    res.status(502).json({ error: 'upstream_failed' })
  }
}