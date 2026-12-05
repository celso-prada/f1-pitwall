// Validação de entrada das funções serverless (prefixo _ = não vira rota).
//
// Por quê (auditoria de segurança 2026-12): os proxies aceitavam qualquer
// caminho/query e o cache de borda da Vercel usa a URL inteira como chave —
// bastava acrescentar `?x=<aleatório>` para furar o cache e fazer CADA chamada
// executar a função e bater na Jolpica / f1api.dev / feed da F1. Isso gasta a
// cota do plano Hobby e pode fazer os upstreams bloquearem os IPs da Vercel.
//
// Regra: só passa a forma CANÔNICA de cada recurso que o app de fato usa
// (segmentos simples, query só limit/offset numéricos em ordem fixa). Qualquer
// variação → 400, sem tocar o upstream. Assim cada recurso tem UMA URL e o
// cache de borda não pode ser contornado.

const SEG = /^[A-Za-z0-9_]{1,48}$/
const SEG_DASH = /^[A-Za-z0-9_-]{1,48}$/

// Query canônica: só as chaves permitidas, valores inteiros na faixa, sem
// repetição e na ordem alfabética (é a ordem que o cliente já usa).
function canonicalQuery(qs, allowed) {
  if (!qs) return ''
  const params = new URLSearchParams(qs)
  const out = []
  for (const [k, v] of params) {
    const range = allowed[k]
    if (!range || out.some(([seen]) => seen === k) || !/^\d{1,5}$/.test(v)) return null
    const n = Number(v)
    if (n < range[0] || n > range[1]) return null
    out.push([k, String(n)])
  }
  const sorted = [...out].sort((a, b) => a[0].localeCompare(b[0]))
  const canon = sorted.map(([k, v]) => `${k}=${v}`).join('&')
  // Rejeita formas equivalentes porém diferentes (ordem trocada, zeros à
  // esquerda): uma URL por recurso.
  if (canon !== qs) return null
  return canon ? `?${canon}` : ''
}

// Jolpica/Ergast: "<raiz>/<seg>/…/<seg>.json[?limit=&offset=]"
const JOLPICA_ROOT = /^(current|\d{4}|drivers|circuits|constructors)$/
export function canonicalJolpicaPath(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > 160) return null
  const parts = raw.replace(/^\//, '').split('?')
  if (parts.length > 2) return null
  const [p, qs = ''] = parts
  if (!p.endsWith('.json')) return null
  const segs = p.slice(0, -'.json'.length).split('/')
  if (segs.length < 1 || segs.length > 5) return null
  if (!JOLPICA_ROOT.test(segs[0]) || !segs.every(s => SEG.test(s))) return null
  const q = canonicalQuery(qs, { limit: [1, 100], offset: [0, 5000] })
  if (q == null) return null
  return `${segs.join('/')}.json${q}`
}

// f1api.dev: "<ano|current|drivers|circuits>/<seg>…" sem query.
const F1API_ROOT = /^(current|\d{4}|drivers|circuits)$/
export function canonicalF1apiPath(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > 120 || raw.includes('?')) return null
  const segs = raw.replace(/^\//, '').split('/')
  if (segs.length < 1 || segs.length > 4) return null
  if (!F1API_ROOT.test(segs[0]) || !segs.every(s => SEG_DASH.test(s))) return null
  return segs.join('/')
}

// Endpoints sem parâmetros (/api/live, /api/health): qualquer query é rejeitada,
// pois só serviria para contornar o cache de borda.
export function hasUnexpectedQuery(query, allowedKeys = []) {
  return Object.keys(query ?? {}).some(k => !allowedKeys.includes(k))
}

