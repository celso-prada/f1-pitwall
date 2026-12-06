import { useQuery } from '@tanstack/react-query'
import { getLiveSnapshot, normalizeLive } from '../api/livetiming'
import { applyBlipGuard, liveRefetchMs } from '../utils/liveBlip'

// Último retrato ao vivo (módulo: a query é única e deduplicada no app).
let lastLive = null

// Busca com tolerância a "piscadas" do StreamingStatus (ver utils/liveBlip).
async function fetchLive() {
  const raw = await getLiveSnapshot()
  const out = applyBlipGuard(lastLive, raw)
  lastLive = out.lastLive
  return out.res
}

// Poll do feed oficial via /api/live. Quando há sessão (live:true) atualiza a
// cada 3s (o atraso médio de espera é metade do intervalo — cada segundo conta
// para ficar à frente da TV) e segue rápido por 2 min depois; senão, 20s.
export function useLiveTiming() {
  return useQuery({
    queryKey: ['liveSnapshot'],
    queryFn: fetchLive,
    refetchInterval: (query) => liveRefetchMs(!!query.state.data?.live, lastLive?.at),
    refetchOnWindowFocus: true,
    staleTime: 2000,
    retry: 1,
    select: (res) => ({
      live: !!res?.live,
      blip: !!res?.blip,
      status: res?.status,
      error: res?.error,
      ts: res?.ts,
      recentEvent: res?.recentEvent ?? null,
      data: res?.live ? normalizeLive(res.snapshot) : null,
    }),
  })
}
