// GET /api/legenda?path=<caminho oficial do rádio> → { en, pt, noise }.
// Ver api/_legenda.mjs. Sem GROQ_API_KEY o recurso fica desligado (503
// "disabled") e a interface simplesmente não mostra legenda.
import { canonicalRadioPath, transcribeRadio } from './_legenda.mjs'
import { hasUnexpectedQuery } from './_guard.mjs'

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  const path = canonicalRadioPath(String(req.query.path ?? ''))
  if (req.method !== 'GET' || !path || hasUnexpectedQuery(req.query, ['path'])) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(400).json({ error: 'invalid path' })
    return
  }
  const key = process.env.GROQ_API_KEY
  if (!key) {
    res.setHeader('Cache-Control', 'public, s-maxage=300')
    res.status(503).json({ error: 'disabled' })
    return
  }
  try {
    const out = await transcribeRadio(path, { key, env: process.env })
    // O rádio nunca muda: a borda guarda por 1 ano (cada rádio é transcrito uma
    // vez) e o navegador por 1 dia.
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable')
    res.status(200).json(out)
  } catch (err) {
    const status = err?.status ?? 502
    if (status === 404) {
      // O mp3 sai 15–40 s depois da captura: tentar de novo logo.
      res.setHeader('Cache-Control', 'public, s-maxage=10')
    } else {
      res.setHeader('Cache-Control', 'no-store')
      if (status === 429) res.setHeader('Retry-After', '20')
    }
    res.status(status === 429 ? 503 : status).json({ error: err?.message || 'failed' })
  }
}
