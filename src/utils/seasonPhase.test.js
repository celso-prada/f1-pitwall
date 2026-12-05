import { describe, it, expect } from 'vitest'
import { seasonPhase, standingsSeasonFor, displayYearFor, leaderLabel } from './seasonPhase'

const cal = (season, dates) => dates.map((d, i) => ({
  season, round: String(i + 1), date: d, time: '13:00:00Z', raceName: `GP ${i + 1}`,
}))

describe('seasonPhase', () => {
  const season2026 = cal('2026', ['2026-03-08', '2026-11-29', '2026-12-06'])

  it('in-season: corrida concluída e corrida por vir', () => {
    const now = Date.UTC(2026, 11, 5, 12) // véspera da final
    const p = seasonPhase(season2026, { now })
    expect(p.phase).toBe('in-season')
    expect(p.nextRace.raceName).toBe('GP 3')
    expect(p.lastRound).toBe(2)
  })

  it('durante a corrida final segue in-season (a final ainda é a "próxima")', () => {
    const now = Date.UTC(2026, 11, 6, 14) // 1h após a largada
    expect(seasonPhase(season2026, { now }).phase).toBe('in-season')
  })

  it('season-over logo após a bandeirada confirmada pelo feed', () => {
    const now = Date.UTC(2026, 11, 6, 14, 45)
    const p = seasonPhase(season2026, { now, liveRaceFinished: true })
    expect(p.phase).toBe('season-over')
    expect(p.nextRace).toBe(null)
    expect(p.season).toBe('2026')
  })

  it('season-over sem feed, depois da janela de transmissão', () => {
    const now = Date.UTC(2026, 11, 20)
    expect(seasonPhase(season2026, { now }).phase).toBe('season-over')
  })

  it('pre-season quando a Jolpica já virou para o ano novo sem corridas', () => {
    const now = Date.UTC(2027, 0, 15)
    const p = seasonPhase(cal('2027', ['2027-03-14', '2027-03-21']), { now })
    expect(p.phase).toBe('pre-season')
    expect(p.nextRace.raceName).toBe('GP 1')
  })

  it('unknown sem calendário', () => {
    expect(seasonPhase([]).phase).toBe('unknown')
    expect(seasonPhase(undefined).phase).toBe('unknown')
  })
})

describe('standingsSeasonFor / displayYearFor / leaderLabel', () => {
  it('pré-temporada usa o ano anterior explícito', () => {
    const ctx = { phase: 'pre-season', season: '2027' }
    expect(standingsSeasonFor(ctx)).toBe('2026')
    expect(displayYearFor(ctx)).toBe('2026')
    expect(leaderLabel(ctx)).toBe('Campeão 2026')
  })
  it('temporada encerrada mantém "current" e já chama de campeão', () => {
    const ctx = { phase: 'season-over', season: '2026' }
    expect(standingsSeasonFor(ctx)).toBe('current')
    expect(leaderLabel(ctx)).toBe('Campeão 2026')
  })
  it('durante a temporada é líder', () => {
    expect(leaderLabel({ phase: 'in-season', season: '2026' })).toBe('Líder do Campeonato')
    expect(standingsSeasonFor({ phase: 'in-season', season: '2026' })).toBe('current')
  })
})
