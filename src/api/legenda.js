// Legendas PT-BR dos rádios (ver api/_legenda.mjs). Fila com no máx. 2 pedidos
// simultâneos: a lista de uma corrida tem dezenas de rádios e o plano gratuito
// do Groq limita pedidos por minuto.
import { useQuery } from '@tanstack/react-query'

const RADIO_HOST = 'https://livetiming.formula1.com/static/'
const MAX_PARALLEL = 2
let active = 0
const queue = []
function pump() {
  while (active < MAX_PARALLEL && queue.length) {
    const job = queue.shift()
    active++
    job().finally(() => { active--; pump() })
  }
}
const enqueue = fn => new Promise((resolve, reject) => { queue.push(() => fn().then(resolve, reject)); pump() })
const sleep = ms => new Promise(r => setTimeout(r, ms))

export function radioPath(url) {
  if (typeof url !== 'string' || !url.startsWith(RADIO_HOST)) return null
  try { return decodeURIComponent(url.slice(RADIO_HOST.length)) } catch { return null }
}

// Recurso desligado no servidor (sem chave): para de pedir nesta visita.
let disabled = false

export async function getLegenda(path) {
  if (disabled) { const e = new Error('disabled'); e.status = 503; throw e }
  for (let attempt = 0; ; attempt++) {
    const res = await enqueue(() => fetch(`/api/legenda?path=${encodeURIComponent(path)}`, { signal: AbortSignal.timeout(45000) }))
    if (res.ok) return res.json()
    const body = await res.json().catch(() => ({}))
    if (res.status === 503 && body.error === 'disabled') { disabled = true }
    // mp3 ainda não publicado (404) ou limite do Groq (503): tenta de novo.
    else if ((res.status === 404 || res.status === 503) && attempt < 3) {
      await sleep(res.status === 404 ? 15000 : 20000 * (attempt + 1))
      continue
    }
    const e = new Error(body.error || `HTTP ${res.status}`); e.status = res.status; throw e
  }
}

export function useLegenda(url, enabled = true) {
  const path = radioPath(url)
  return useQuery({
    queryKey: ['legenda', path],
    queryFn: () => getLegenda(path),
    enabled: !!path && enabled,
    staleTime: Infinity,
    gcTime: 6 * 60 * 60 * 1000,
    retry: false,
  })
}
