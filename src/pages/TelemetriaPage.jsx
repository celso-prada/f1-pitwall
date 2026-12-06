import { useState, useMemo } from 'react'
import { Gauge, Activity, Timer, ChevronDown } from 'lucide-react'
import { Panel } from '../components/ui/Panel'
import { Skeleton } from '../components/ui/Skeleton'
import { TelemetryChart } from '../components/telemetry/TelemetryChart'
import { PaceChart } from '../components/telemetry/PaceChart'
import { DeltaChart, DegradationList } from '../components/telemetry/DeltaChart'
import { LapStatsCard } from '../components/telemetry/LapStatsCard'
import { getTeamColor } from '../utils/teamColors'
import { fastestLap, lapStats } from '../api/telemetry'
import {
  useSeasonSessions, useSessionDriversList, useDriversLaps, useLapTelemetry,
} from '../hooks/useTelemetry'
import { sessionNamePt } from '../utils/ptbr'
import { OpenF1LiveNotice } from '../components/ui/OpenF1LiveNotice'

const MAX_DRIVERS = 5 // pace chart; telemetry overlay uses the first 2

function sessionLabel(s) {
  return `${s.meeting_name ?? s.country_name ?? 'GP'} · ${sessionNamePt(s.session_name ?? s.session_type)}`
}

function driverMeta(d) {
  return {
    number: d.driver_number,
    acronym: d.name_acronym ?? `#${d.driver_number}`,
    full_name: d.full_name ?? d.broadcast_name ?? d.name_acronym,
    team_name: d.team_name ?? '',
    color: getTeamColor(d.team_name, d.team_colour),
    headshot: d.headshot_url ?? null,
  }
}

// ── Session dropdown ─────────────────────────────────────────────────────────
function SessionSelect({ sessions, value, onChange }) {
  return (
    <div className="relative w-full sm:w-auto">
      <select
        value={value ?? ''}
        onChange={e => onChange(Number(e.target.value))}
        className="appearance-none w-full sm:w-auto sm:min-w-[260px] num text-xs font-semibold text-text pl-3 pr-9 py-2.5 rounded-lg cursor-pointer focus:outline-none"
        style={{ background: '#0d0d0d', border: '1px solid var(--color-border-strong)' }}
      >
        {sessions.map(s => (
          <option key={s.session_key} value={s.session_key} style={{ background: '#0d0d0d' }}>
            {sessionLabel(s)}
          </option>
        ))}
      </select>
      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-500" />
    </div>
  )
}

// ── Driver chips ─────────────────────────────────────────────────────────────
function DriverPicker({ drivers, selected, onToggle }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {drivers.map(d => {
        const m = driverMeta(d)
        const on = selected.includes(m.number)
        const idx = selected.indexOf(m.number)
        return (
          <button
            key={m.number}
            onClick={() => onToggle(m.number)}
            className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wide transition-all"
            style={{
              background: on ? m.color + '20' : '#101010',
              color: on ? m.color : 'var(--color-text-mute)',
              border: `1px solid ${on ? m.color + '70' : 'transparent'}`,
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: on ? m.color : '#333' }} />
            {m.acronym}
            {/* show 1/2 badge for the telemetry comparison pair */}
            {on && idx < 2 && (
              <span className="num text-[8px] px-1 rounded" style={{ background: m.color, color: '#000' }}>
                {idx + 1}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function TelemetriaPage() {
  const { data: sessions, isLoading: sessionsLoading } = useSeasonSessions()
  const [pickedKey, setPickedKey] = useState(null)
  const [selected, setSelected] = useState([])

  // Default derivado para a sessão mais recente até o usuário escolher outra —
  // sem efeito (evita o cascading-render que o set-state-in-effect provoca).
  const sessionKey = pickedKey ?? sessions?.[0]?.session_key ?? null
  const setSessionKey = setPickedKey

  const { data: drivers, isLoading: driversLoading } = useSessionDriversList(sessionKey)

  // Semeia os 2 primeiros pilotos quando a sessão muda. Reset em fase de render
  // (padrão "you might not need an effect"): só re-semeia quando a sessão troca,
  // então não atropela a seleção do usuário num refetch em background.
  const [seedKey, setSeedKey] = useState(null)
  if (drivers?.length && seedKey !== sessionKey) {
    setSeedKey(sessionKey)
    setSelected(drivers.slice(0, 2).map(d => d.driver_number))
  }

  const toggle = (num) => {
    setSelected(prev => {
      if (prev.includes(num)) return prev.filter(n => n !== num)
      if (prev.length >= MAX_DRIVERS) return [...prev.slice(1), num]
      return [...prev, num]
    })
  }

  const driverByNum = useMemo(
    () => Object.fromEntries((drivers ?? []).map(d => [d.driver_number, driverMeta(d)])),
    [drivers],
  )

  const { byDriver: lapsByDriver, isLoading: lapsLoading } = useDriversLaps(sessionKey, selected)

  // Telemetry comparison pair = first two selected drivers.
  const [a, b] = selected
  const telA = useLapTelemetry(sessionKey, a, lapsByDriver[a])
  const telB = useLapTelemetry(sessionKey, b, lapsByDriver[b])

  const session = sessions?.find(s => s.session_key === sessionKey)
  // "Ritmo de corrida" só faz sentido em corrida/sprint (não em treino/quali).
  const isRaceSession = /^(Race|Sprint)$/i.test(session?.session_name ?? '') || session?.session_type === 'Race'

  // Build the entries the charts/cards consume.
  const pairEntries = [
    { num: a, tel: telA },
    { num: b, tel: telB },
  ]
    .filter(x => x.num != null && driverByNum[x.num])
    .map(({ num, tel }) => {
      const meta = driverByNum[num]
      const fl = fastestLap(lapsByDriver[num] ?? [])
      return {
        ...meta,
        samples: tel.data ?? [],
        lapTime: fl?.lap_duration ?? null,
        stats: lapStats(tel.data ?? []),
      }
    })

  const paceEntries = selected
    .filter(n => driverByNum[n])
    .map(n => ({ ...driverByNum[n], laps: lapsByDriver[n] ?? [] }))

  // Par 1 e 2 para o delta volta-a-volta (ROADMAP 4.3).
  const [deltaA, deltaB] = [a, b].map(n => (n != null && driverByNum[n] ? { ...driverByNum[n], laps: lapsByDriver[n] ?? [] } : null))

  if (sessionsLoading) {
    return (
      <div className="w-full max-w-[1800px] mx-auto px-4 lg:px-6 py-6 space-y-4">
        <OpenF1LiveNotice />
        <Skeleton height={40} width={320} />
        <Skeleton height={300} rounded={12} />
      </div>
    )
  }

  if (!sessions?.length) {
    return (
      <div className="w-full max-w-[1800px] mx-auto px-4 lg:px-6 py-20 text-center text-neutral-600 space-y-4">
        <OpenF1LiveNotice />
        <Gauge size={32} className="mx-auto mb-3 text-neutral-700" />
        <p className="text-sm">Nenhuma sessão com telemetria disponível</p>
      </div>
    )
  }

  return (
    <div className="w-full max-w-[1800px] mx-auto px-4 lg:px-6 py-6 space-y-4">
      <OpenF1LiveNotice />
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <Gauge size={22} style={{ color: 'var(--color-f1)' }} />
            <h1 className="text-2xl font-display font-bold text-text tracking-wide uppercase">Telemetria</h1>
          </div>
          <p className="text-xs text-neutral-500 ml-9">
            Volta rápida, ritmo e dados de carro · fonte OpenF1 (2023+)
          </p>
        </div>
        <SessionSelect sessions={sessions} value={sessionKey} onChange={setSessionKey} />
      </div>

      {/* Driver picker */}
      <Panel title="Pilotos" icon={<Activity size={12} aria-hidden />} padding="p-3"
        right={<span className="hidden sm:inline text-[9px] text-neutral-600 uppercase tracking-widest">1 e 2 = comparação de telemetria · até {MAX_DRIVERS} no ritmo</span>}>
        {driversLoading
          ? <Skeleton height={32} />
          : <DriverPicker drivers={drivers ?? []} selected={selected} onToggle={toggle} />}
      </Panel>

      {/* Telemetry overlay */}
      <Panel title="Comparação — Volta Mais Rápida" icon={<Gauge size={12} aria-hidden />} padding="p-4">
        <p className="text-[11px] text-neutral-500 leading-snug -mt-1 mb-3">
          Sobrepõe a melhor volta dos pilotos <span className="text-neutral-300 font-semibold">1</span> e{' '}
          <span className="text-neutral-300 font-semibold">2</span>. Use as abas para alternar entre velocidade,
          acelerador, freio, marcha e RPM — onde uma linha fica acima da outra, aquele piloto foi melhor naquele
          ponto da pista (freia mais tarde, acelera antes ou atinge maior velocidade).
        </p>
        {(telA.isLoading || telB.isLoading) && selected.length
          ? <Skeleton height={300} rounded={8} />
          : <TelemetryChart drivers={pairEntries} />}
      </Panel>

      {/* Stats + pace */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <Panel title={isRaceSession ? 'Ritmo de Corrida' : 'Tempo por Volta'} icon={<Timer size={12} aria-hidden />} padding="p-4">
            <p className="text-[11px] text-neutral-500 leading-snug -mt-1 mb-3">
              {isRaceSession
                ? 'Cada ponto é o tempo de uma volta na corrida. Quanto mais baixo, mais rápida a volta. Linha constante = ritmo firme; subidas indicam pneu desgastando, tráfego ou safety car.'
                : 'Cada ponto é o tempo de uma volta nesta sessão. Em treino e classificação os pilotos alternam voltas rápidas e voltas lentas de preparação, então os pontos baixos são as tentativas para valer.'}
              {' '}Voltas de box/entrada são omitidas.
            </p>
            {lapsLoading
              ? <Skeleton height={260} rounded={8} />
              : <PaceChart drivers={paceEntries} />}
          </Panel>
        </div>
        <div className="space-y-3">
          <p className="text-[10px] text-neutral-600 uppercase tracking-widest font-semibold px-1">
            Resumo da volta rápida · pilotos 1 e 2
          </p>
          {pairEntries.length
            ? pairEntries.map(d => <LapStatsCard key={d.number} driver={d} />)
            : <div className="card p-6 text-center text-xs text-neutral-600">Selecione pilotos para ver o resumo</div>}
        </div>
      </div>

      {/* Delta volta-a-volta + degradação (ROADMAP 4.3) — só em corrida/sprint:
          em treino/quali as voltas de preparação distorcem os dois gráficos. */}
      {isRaceSession && <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel title="Delta Volta a Volta — Pilotos 1 e 2" icon={<Timer size={12} aria-hidden />} padding="p-4">
          <p className="text-[11px] text-neutral-500 leading-snug -mt-1 mb-3">
            Diferença ACUMULADA de tempo entre os dois primeiros selecionados. A linha subindo = o piloto 1 perdendo
            para o 2; descendo = o contrário. É como acompanhar a briga ganhar ou perder terreno volta a volta.
          </p>
          {lapsLoading ? <Skeleton height={240} rounded={8} /> : <DeltaChart a={deltaA} b={deltaB} />}
        </Panel>
        <Panel title="Degradação de Pneu por Stint" icon={<Activity size={12} aria-hidden />} padding="p-4">
          <p className="text-[11px] text-neutral-500 leading-snug -mt-1 mb-3">
            Quanto o tempo de volta piora a cada volta dentro de cada stint (relé do pneu). Verde = ritmo firme,
            vermelho = caindo rápido. Voltas de safety car/tráfego são descartadas.
          </p>
          {lapsLoading ? <Skeleton height={120} rounded={8} /> : <DegradationList drivers={paceEntries} />}
        </Panel>
      </div>}

      {session && (
        <p className="text-[10px] text-neutral-600 text-center pt-2">
          {sessionLabel(session)} · {new Date(session.date_start).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}
        </p>
      )}
    </div>
  )
}
