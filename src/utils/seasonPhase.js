// Fase da temporada — funções puras que decidem O QUE a Home/Header/Classificação
// devem mostrar ao longo do ano, inclusive na entressafra (dez → mar).
//
//   in-season   → há corrida concluída E corrida por vir (o normal).
//   season-over → todas as corridas do calendário atual terminaram (logo após a
//                 última bandeirada, até a Jolpica "virar" para o ano seguinte).
//   pre-season  → a Jolpica já virou ('current' = ano novo) mas nenhuma corrida
//                 aconteceu ainda: a classificação "atual" está VAZIA, então a
//                 tela mostra o campeonato anterior e a contagem para a abertura.
//   unknown     → sem calendário (carregando / fontes fora).
import { getNextRace, latestCompletedRound } from './format'

export function seasonPhase(races, opts = {}) {
  const list = races ?? []
  if (!list.length) return { phase: 'unknown', season: null, nextRace: null, lastRound: null }
  const season = list[0]?.season ?? null
  const nextRace = getNextRace(list, opts)
  const last = latestCompletedRound(list, opts)
  const phase = !nextRace ? 'season-over' : !last ? 'pre-season' : 'in-season'
  return { phase, season, nextRace, lastRound: last?.round ?? null }
}

// Temporada cujos NÚMEROS (classificação, campeão, pódio) devem aparecer. Na
// pré-temporada a atual está zerada → mostramos o ano anterior, explícito.
export function standingsSeasonFor({ phase, season } = {}) {
  if (phase === 'pre-season' && season && !isNaN(Number(season))) return String(Number(season) - 1)
  return 'current'
}

// Ano exibido nos rótulos ("Campeão 2026", "Pilotos 2026").
export function displayYearFor(ctx = {}) {
  const s = standingsSeasonFor(ctx)
  return s === 'current' ? (ctx.season ?? null) : s
}

// Rótulo do card do líder: durante a temporada é "Líder do Campeonato"; com a
// temporada encerrada (ou na pré-temporada seguinte) ele já é o campeão.
export function leaderLabel(ctx = {}) {
  if (ctx.phase === 'season-over' || ctx.phase === 'pre-season') {
    const y = displayYearFor(ctx)
    return y ? `Campeão ${y}` : 'Campeão'
  }
  return 'Líder do Campeonato'
}
