// Build-time season snapshot.
//
// Runs in `prebuild`, fetches the coherent Jolpica season (calendar with full
// session schedule, standings, and every completed round's results/qualifying)
// and writes public/data/season-<year>.json. The app reads this as the LAST
// RESORT data layer (after the live edge-cached Jolpica): even with a cold edge
// AND Jolpica down, the dashboard still shows a coherent season instead of
// falling onto the mismatched f1api.dev data. A committed baseline ships in the
// repo so the very first build (or a build while Jolpica is down) still works —
// this script only refreshes it, never requires it.
//
// Resilient by design: any fetch failure is swallowed and the previous snapshot
// is kept, so a flaky Jolpica can never break the deploy.
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = 'https://api.jolpi.ca/ergast/f1'
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data')

// A Jolpica limita rajadas (429). Consultas em série, espaçadas, com nova
// tentativa respeitando Retry-After — sem isso o snapshot saía sem corridas.
const sleep = ms => new Promise(r => setTimeout(r, ms))
let lastCall = 0
async function get(path, ms = 10000) {
  for (let attempt = 0; ; attempt++) {
    const wait = lastCall + 350 - Date.now()
    if (wait > 0) await sleep(wait)
    lastCall = Date.now()
    const res = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(ms) })
    if (res.status === 429 && attempt < 4) {
      const ra = Number(res.headers.get('retry-after'))
      await sleep(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 2000 * 2 ** attempt)
      continue
    }
    if (!res.ok) throw new Error(`${path} → ${res.status}`)
    return res.json()
  }
}

// Map a results Race down to what the UI consumes (keeps payload small).
const trimResult = r => ({
  position: r.position, points: r.points, grid: r.grid, status: r.status,
  Time: r.Time, FastestLap: r.FastestLap, Driver: r.Driver, Constructor: r.Constructor,
})
const trimRace = race => ({
  season: race.season, round: race.round, raceName: race.raceName,
  date: race.date, time: race.time, Circuit: race.Circuit,
  Results: (race.Results ?? []).map(trimResult),
})

// Monta o snapshot de UMA temporada ('current' ou um ano). Devolve null se a
// Jolpica não respondeu o calendário (aí o arquivo existente é mantido).
async function buildSeason(which) {
  let season, calendar
  try {
    const cur = await get(`/${which}.json`)
    season = cur.MRData.RaceTable.season
    calendar = cur.MRData.RaceTable.Races ?? []
  } catch (err) {
    console.warn(`[snapshot] could not reach Jolpica for ${which} (${err.message}); keeping existing snapshot.`)
    return null
  }

  const snap = { season, generatedAt: new Date().toISOString(), calendar }

  try {
    const ds = await get(`/${season}/driverStandings.json`)
    snap.driverStandings = ds.MRData.StandingsTable.StandingsLists[0]?.DriverStandings ?? []
  } catch (err) { snap.failed = (snap.failed ?? 0) + 1; console.warn(`[snapshot] driverStandings: ${err.message}`) }

  try {
    const cs = await get(`/${season}/constructorStandings.json`)
    snap.constructorStandings = cs.MRData.StandingsTable.StandingsLists[0]?.ConstructorStandings ?? []
  } catch (err) { snap.failed = (snap.failed ?? 0) + 1; console.warn(`[snapshot] constructorStandings: ${err.message}`) }

  // Completed rounds = those whose race date is on/before today. Fetch their
  // results + qualifying so RacePage and the home podium work fully offline.
  const today = new Date().toISOString().slice(0, 10)
  const completed = calendar.filter(r => r.date && r.date <= today)
  snap.races = {}
  snap.qualifying = {}
  for (const r of completed) {
    try {
      const rr = await get(`/${season}/${r.round}/results.json`)
      const race = rr.MRData.RaceTable.Races[0]
      if (race?.Results?.length) snap.races[r.round] = trimRace(race)
    } catch (err) { snap.failed = (snap.failed ?? 0) + 1; console.warn(`[snapshot] results r${r.round}: ${err.message}`) }
    try {
      const q = await get(`/${season}/${r.round}/qualifying.json`)
      const qr = q.MRData.RaceTable.Races[0]
      if (qr?.QualifyingResults?.length) {
        snap.qualifying[r.round] = {
          season: qr.season, round: qr.round, raceName: qr.raceName,
          Circuit: qr.Circuit, QualifyingResults: qr.QualifyingResults,
        }
      }
    } catch (err) { snap.failed = (snap.failed ?? 0) + 1; console.warn(`[snapshot] qualifying r${r.round}: ${err.message}`) }
  }
  snap.lastRound = Object.keys(snap.races).map(Number).reduce((a, b) => Math.max(a, b), 0) || null
  // Incompleto (falha de rede/429 no meio)? Não grava: um snapshot sem as
  // corridas já disputadas é pior que o anterior. Rodada recém-disputada que a
  // Jolpica ainda não publicou não conta como falha (results vazio, sem erro).
  if (snap.failed) {
    console.warn(`[snapshot] ${snap.failed} consulta(s) falharam para ${season}; mantendo o snapshot existente.`)
    return null
  }
  return snap
}

function write(name, snap) {
  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })
  const file = join(OUT_DIR, `season-${name}.json`)
  writeFileSync(file, JSON.stringify(snap))
  return file
}

async function main() {
  const snap = await buildSeason('current')
  if (!snap) return
  // Arquivo do ano (acervo) + alias estável "latest" que o cliente lê sem saber o ano.
  const file = write(snap.season, snap)
  write('latest', snap)
  console.log(`[snapshot] wrote ${file} — ${snap.calendar.length} races, ${Object.keys(snap.races).length} completed, last round ${snap.lastRound}`)

  // Entressafra: a Jolpica já virou para o ano novo e ainda não houve corrida.
  // Garante que o ano ANTERIOR fique congelado completo (campeão, pódio final),
  // pois é ele que a Home mostra até a abertura.
  if (!snap.lastRound && /^\d{4}$/.test(String(snap.season))) {
    const prev = String(Number(snap.season) - 1)
    const prevSnap = await buildSeason(prev)
    if (prevSnap?.lastRound) {
      console.log(`[snapshot] pre-season: archived ${write(prev, prevSnap)} — last round ${prevSnap.lastRound}`)
    }
  }
}

main().catch(err => {
  // Never fail the build over the snapshot.
  console.warn(`[snapshot] skipped: ${err.message}`)
})