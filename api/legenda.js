// GET /api/legenda?path=<caminho oficial do rádio> → { en, pt, noise, uncertain }.
// Ver api/_legenda.mjs (transcrição/tradução) e api/_legendaStore.mjs
// (armazenamento permanente: o Groq só é chamado para rádio inédito).
// Sem GROQ_API_KEY, serve só o que já está guardado; o resto responde 503
// "disabled" e a interface não mostra legenda.
import { canonicalRadioPath, transcribeRadio } from './_legenda.mjs'
import { makeBlobStore, resolveLegenda } from './_legendaStore.mjs'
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
  try {
    const { data, origin } = await resolveLegenda(path, {
      store: makeBlobStore(process.env),
      transcribe: key ? p => transcribeRadio(p, { key, env: process.env }) : null,
    })
    if (!data) {
      res.setHeader('Cache-Control', 'public, s-maxage=300')
      res.status(503).json({ error: 'disabled' })
      return
    }
    res.setHeader('X-Legenda-Origem', origin)
    // O rádio nunca muda: a borda guarda por 1 ano e o navegador por 1 dia.
    // A borda é só aceleração; o registro permanente é o Blob.
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable')
    res.status(200).json({ noise: data.noise, uncertain: !!data.uncertain, en: data.en, pt: data.pt, model: data.model })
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
