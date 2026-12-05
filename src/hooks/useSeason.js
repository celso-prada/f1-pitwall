import { useQuery } from '@tanstack/react-query'
import { getCalendar } from '../api/jolpica'
import { useLiveTiming } from './useLiveTiming'
import { seasonPhase, standingsSeasonFor, displayYearFor, leaderLabel } from '../utils/seasonPhase'

// Bandeirada confirmada pelo feed oficial: o feed parou de transmitir e reporta
// a CORRIDA como evento recente. Fonte única (antes duplicada em Home/Header).
export function useRaceFinishedSignal() {
  const { data: live } = useLiveTiming()
  return !!live && live.live === false && live.recentEvent?.type === 'Race'
}

// Contexto da temporada para qualquer tela: fase, próxima corrida, qual
// temporada mostrar na classificação e — com a temporada encerrada — a abertura
// do ano seguinte (se a Jolpica já tiver publicado o calendário).
export function useSeasonContext() {
  const { data: races } = useQuery({
    queryKey: ['calendar', 'current'], queryFn: () => getCalendar('current'), staleTime: 3_600_000,
  })
  const liveRaceFinished = useRaceFinishedSignal()
  const ctx = seasonPhase(races, { liveRaceFinished })

  const nextSeasonYear = ctx.phase === 'season-over' && ctx.season && !isNaN(Number(ctx.season))
    ? String(Number(ctx.season) + 1)
    : null
  const { data: nextSeasonCalendar } = useQuery({
    queryKey: ['calendar', nextSeasonYear],
    queryFn: () => getCalendar(nextSeasonYear),
    enabled: !!nextSeasonYear,
    staleTime: 6 * 3_600_000,
  })
  // O fallback f1api.dev pode devolver outro ano; só aceitamos o ano pedido.
  const nextSeasonRaces = (nextSeasonCalendar ?? []).filter(r => String(r.season) === nextSeasonYear)

  return {
    ...ctx,
    races: races ?? [],
    liveRaceFinished,
    standingsSeason: standingsSeasonFor(ctx),
    displayYear: displayYearFor(ctx),
    leaderLabel: leaderLabel(ctx),
    nextSeasonYear,
    nextSeasonRaces,
    nextSeasonFirstRace: nextSeasonRaces[0] ?? null,
  }
}
