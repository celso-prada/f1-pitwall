import { useQuery } from '@tanstack/react-query'
import { getLiveSnapshot, normalizeLive } from '../api/livetiming'

// Poll do feed oficial via /api/live. Quando há sessão (live:true) atualiza a
// cada 3s (o atraso médio de espera é metade do intervalo — cada segundo conta
// para ficar à frente da TV); quando não há, espaça para 20s.
export function useLiveTiming() {
  return useQuery({
    queryKey: ['liveSnapshot'],
    queryFn: getLiveSnapshot,
    refetchInterval: (query) => (query.state.data?.live ? 3000 : 20000),
    refetchOnWindowFocus: true,
    staleTime: 2000,
    retry: 1,
    select: (res) => ({
      live: !!res?.live,
      status: res?.status,
      error: res?.error,
      ts: res?.ts,
      recentEvent: res?.recentEvent ?? null,
      data: res?.live ? normalizeLive(res.snapshot) : null,
    }),
  })
}
