// Edge-cache warmer, triggered by a Vercel Cron (see vercel.json).
//
// After a race weekend the aggregate endpoints change. This pings the key
// Jolpica proxy paths on our own public origin so the edge cache revalidates
// proactively — the first real visitor then already gets fresh standings/results.
//
// Segurança (2026-12):
// - Só executa com o segredo do cron. A Vercel envia `Authorization: Bearer
//   <CRON_SECRET>` nas execuções agendadas quando a variável CRON_SECRET existe
//   no projeto. Sem a variável configurada, o endpoint fica DESLIGADO (401),
//   em vez de aberto para qualquer pessoa disparar.
// - A origem vem da variável da Vercel (VERCEL_PROJECT_PRODUCTION_URL), nunca de
//   cabeçalhos do cliente (Host / X-Forwarded-Host), que poderiam apontar os
//   fetches para outro host.
export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(401).json({ error: 'unauthorized' })
    return
  }
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (!host) {
    res.status(500).json({ error: 'no production url' })
    return
  }
  const base = `https://${host}`
  const paths = [
    'current/driverStandings.json',
    'current/constructorStandings.json',
    'current.json',
    'current/last/results.json',
  ]
  const settled = await Promise.allSettled(
    paths.map(p => fetch(`${base}/api/jolpica?path=${encodeURIComponent(p)}`, {
      signal: AbortSignal.timeout(12000),
    })),
  )
  res.setHeader('Cache-Control', 'no-store')
  res.status(200).json({ warmed: paths, status: settled.map(s => s.status) })
}