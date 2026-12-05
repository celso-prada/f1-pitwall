import { describe, it, expect } from 'vitest'
import { canonicalJolpicaPath, canonicalF1apiPath, hasUnexpectedQuery } from './_guard.mjs'

describe('canonicalJolpicaPath — aceita tudo que o app usa', () => {
  const ok = [
    'current.json', '2026.json', '2027.json',
    'current/driverStandings.json', '2026/constructorStandings.json',
    'current/last/results.json', '2026/last/results.json',
    '2026/23/results.json', '2026/5/qualifying.json',
    '2026/5/laps.json?limit=100&offset=0', '2026/5/laps.json?limit=100&offset=100',
    'current/drivers/max_verstappen/results.json',
    'current/drivers/max_verstappen/driverStandings.json',
    'current/constructors/red_bull/constructorStandings.json',
    '2026/constructors/mclaren/results.json?limit=100',
    'drivers/senna.json', 'drivers/senna/driverStandings.json?limit=30',
    'drivers/senna/grid/1/results.json?limit=1', 'drivers/senna/results/1.json?limit=1',
    'drivers/hamilton/results.json?limit=100&offset=300',
    'drivers/hamilton/seasons.json?limit=100',
    'circuits/yas_marina/results/1.json?limit=100',
  ]
  for (const p of ok) it(p, () => expect(canonicalJolpicaPath(p)).toBe(p))
  it('tolera barra inicial', () => expect(canonicalJolpicaPath('/current.json')).toBe('current.json'))
})

describe('canonicalJolpicaPath — rejeita abuso', () => {
  const bad = [
    '', '../x', 'current.json?x=1', 'current.json?limit=100&x=1',
    'current.json?offset=0&limit=100', // ordem não canônica
    'current.json?limit=0100', 'current.json?limit=1000', 'current.json?limit=1&limit=2',
    'current', 'current.xml', 'evil.com/x.json', 'http://evil/x.json',
    'current/%2e%2e/x.json', 'current/a b.json', 'a/b/c/d/e/f.json',
    'current.json?a?b', 'x'.repeat(200) + '.json',
  ]
  for (const p of bad) it(JSON.stringify(p).slice(0, 60), () => expect(canonicalJolpicaPath(p)).toBe(null))
  it('não-string', () => { expect(canonicalJolpicaPath(undefined)).toBe(null); expect(canonicalJolpicaPath(['a'])).toBe(null) })
})

describe('canonicalF1apiPath', () => {
  it('aceita os caminhos do app', () => {
    for (const p of ['current', '2026', '2026/5/race', '2026/5/qualy', 'current/drivers-championship',
      '2026/constructors-championship', '2026/drivers/max_verstappen', 'circuits/monaco', 'drivers/senna']) {
      expect(canonicalF1apiPath(p)).toBe(p)
    }
  })
  it('rejeita query e lixo', () => {
    for (const p of ['current?x=1', '', 'evil/x', '../x', 'a/b/c/d/e', 'current/a.b']) {
      expect(canonicalF1apiPath(p)).toBe(null)
    }
  })
})

describe('hasUnexpectedQuery', () => {
  it('sem query passa', () => expect(hasUnexpectedQuery({})).toBe(false))
  it('chave extra falha', () => expect(hasUnexpectedQuery({ x: '1' })).toBe(true))
  it('chave permitida passa', () => expect(hasUnexpectedQuery({ path: 'a' }, ['path'])).toBe(false))
})
