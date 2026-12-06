import { describe, it, expect } from 'vitest'
import { applyBlipGuard, liveRefetchMs, BLIP_MS } from './liveBlip'

const LIVE = { live: true, status: 'Available', snapshot: { LapCount: { CurrentLap: 56 } } }
const OFFLINE_BLIP = { live: false, status: 'Offline', recentEvent: null }
const ENDED = { live: false, status: 'Available', recentEvent: { gp: 'Abu Dhabi Grand Prix', name: 'Race', type: 'Race' } }

describe('applyBlipGuard', () => {
  it('resposta ao vivo passa e vira o último retrato', () => {
    const { res, lastLive } = applyBlipGuard(null, LIVE, 1000)
    expect(res).toBe(LIVE)
    expect(lastLive.at).toBe(1000)
  })
  it('piscada "Offline" logo após o ao vivo mantém o último retrato (Abu Dhabi V56)', () => {
    const { lastLive } = applyBlipGuard(null, LIVE, 1000)
    const out = applyBlipGuard(lastLive, OFFLINE_BLIP, 1000 + 10_000)
    expect(out.res.live).toBe(true)
    expect(out.res.blip).toBe(true)
    expect(out.res.snapshot.LapCount.CurrentLap).toBe(56)
  })
  it('encerramento confirmado pelo feed não é segurado', () => {
    const { lastLive } = applyBlipGuard(null, LIVE, 1000)
    const out = applyBlipGuard(lastLive, ENDED, 5000)
    expect(out.res).toBe(ENDED)
  })
  it('depois da janela, offline vale', () => {
    const { lastLive } = applyBlipGuard(null, LIVE, 1000)
    const out = applyBlipGuard(lastLive, OFFLINE_BLIP, 1000 + BLIP_MS + 1)
    expect(out.res).toBe(OFFLINE_BLIP)
    expect(out.lastLive).toBe(null)
  })
  it('sem histórico ao vivo, offline vale', () => {
    expect(applyBlipGuard(null, OFFLINE_BLIP, 1).res).toBe(OFFLINE_BLIP)
  })
})

describe('liveRefetchMs', () => {
  it('3 s ao vivo e por 2 min depois; 20 s fora', () => {
    expect(liveRefetchMs(true, null, 0)).toBe(3000)
    expect(liveRefetchMs(false, 1000, 61_000)).toBe(3000)
    expect(liveRefetchMs(false, 1000, 122_000)).toBe(20000)
    expect(liveRefetchMs(false, null, 0)).toBe(20000)
  })
})
