import { useNavigate, useLocation } from 'react-router-dom'
import { useLiveTiming } from '../../hooks/useLiveTiming'
import { useCountdown } from '../../hooks/useCountdown'
import { isToday, countdownUnits, raceISO } from '../../utils/format'
import { useSeasonContext } from '../../hooks/useSeason'
import { useLiveStatusRefresh } from '../../hooks/useStandings'
import { TickerBar } from '../live/TickerBar'
import { Radio, BarChart2, Calendar, Home, Headphones, Gauge, Activity, Maximize2, Minimize2 } from 'lucide-react'
import { useFullscreen } from '../../hooks/useFullscreen'
import { useTextSize } from '../../hooks/useTextSize'

function CountdownUnit({ value, label }) {
  return (
    <div className="flex flex-col items-center min-w-[26px]">
      <span className="num text-sm font-bold text-text tabular-nums leading-tight">
        {String(value).padStart(2, '0')}
      </span>
      <span className="text-[7px] text-text-mute uppercase tracking-widest leading-none">{label}</span>
    </div>
  )
}

function NextRaceCountdown() {
  const navigate = useNavigate()
  // Fonte única da fase da temporada (bandeirada do feed incluída). Com a
  // temporada encerrada, o alvo passa a ser a abertura do ano seguinte — se o
  // calendário já foi publicado; senão o contador simplesmente some.
  const season = useSeasonContext()
  const nextRace = season.phase === 'season-over' ? season.nextSeasonFirstRace : season.nextRace
  const raceDateTime = nextRace ? raceISO(nextRace.date, nextRace.time) : null
  const countdown = useCountdown(raceDateTime)

  if (!nextRace || !countdown) return null

  const raceDay = isToday(nextRace.date)
  const handleClick = () => {
    if (raceDay) navigate('/live')
    else navigate(`/circuit/${nextRace.Circuit.circuitId}`)
  }

  return (
    <button
      onClick={handleClick}
      aria-label={raceDay ? 'Sessão ao vivo — acompanhar' : `Ver circuito — ${nextRace.raceName.replace(' Grand Prix', ' GP')}`}
      className="flex items-center gap-3 hover:opacity-80 transition-opacity"
    >
      <div className="hidden md:flex flex-col text-right leading-tight">
        <span className="text-[9px] text-text-mute uppercase tracking-wider">Próxima corrida</span>
        <span className="text-xs font-bold text-text">{nextRace.raceName.replace(' Grand Prix', ' GP')}</span>
      </div>
      <div className="flex items-center gap-1 px-3 py-2 rounded-lg"
        style={{ background: 'var(--color-surface-2)', border: '1px solid var(--color-border-strong)' }}>
        {countdownUnits(countdown).map((u, i) => (
          <div key={u.short} className="flex items-center gap-1">
            {i > 0 && <span className="text-text-mute font-bold text-xs num self-center pb-2">:</span>}
            <CountdownUnit value={u.v} label={u.short} />
          </div>
        ))}
      </div>
    </button>
  )
}

// Botão "A" de tamanho do texto: normal → grande → muito grande (acessibilidade
// 50+). Visível também no celular, onde o texto miúdo mais atrapalha.
function TextSizeButton() {
  const { size, label, cycle } = useTextSize()
  const next = size === 'normal' ? 'grande' : size === 'grande' ? 'muito grande' : 'normal'
  return (
    <button
      onClick={cycle}
      aria-label={`${label}. Tocar para texto ${next}`}
      title={`${label} — tocar para texto ${next}`}
      className="flex items-center justify-center h-8 min-w-8 px-1.5 rounded-lg transition-colors hover:bg-[#141414] font-bold leading-none"
      style={{ color: size === 'normal' ? 'var(--color-text-dim)' : 'var(--color-f1)', border: '1px solid var(--color-border-strong)' }}
    >
      <span className="text-[13px]">A</span>
      {size !== 'normal' && <span className="text-[11px]">{size === 'grande' ? '+' : '++'}</span>}
    </button>
  )
}

function LiveSessionBadge() {
  // Usa o feed oficial via /api/live (mesma query da LivePage — dedupada pelo
  // react-query). Substitui o getLatestSession do OpenF1, que era bloqueado
  // durante a sessão ao vivo e gerava erros de CORS no console.
  const { data: live } = useLiveTiming()
  const navigate = useNavigate()

  if (!live?.live) return null

  return (
    <button
      onClick={() => navigate('/live')}
      aria-label="Sessão ao vivo — acompanhar"
      className="flex items-center gap-1.5 px-2 py-1 rounded-lg border transition-colors hover:border-red-500/60"
      style={{ background: 'rgba(225,6,0,0.08)', borderColor: 'rgba(225,6,0,0.3)' }}
    >
      <div className="w-1.5 h-1.5 rounded-full bg-red-500 live-dot" />
      <span className="text-red-400 text-[10px] font-bold tracking-wider hidden sm:block">AO VIVO</span>
    </button>
  )
}

// `short` is the compact label for the mobile bottom bar (6 items now — the long
// names wrap onto two lines otherwise). Desktop uses `label`.
const NAV = [
  { path: '/',           label: 'Home',          short: 'Home',     icon: Home },
  { path: '/live',       label: 'Ao Vivo',       short: 'Ao Vivo',  icon: Radio },
  { path: '/standings',  label: 'Classificação', short: 'Classif.', icon: BarChart2 },
  { path: '/calendar',   label: 'Calendário',    short: 'Calendário', icon: Calendar },
  { path: '/radio',      label: 'Rádio',         short: 'Rádio',    icon: Headphones },
  { path: '/telemetria', label: 'Telemetria',    short: 'Telem.',   icon: Gauge },
]

export function Header() {
  const navigate = useNavigate()
  const location = useLocation()
  const { active: fsActive, toggle: toggleFs, supported: fsSupported } = useFullscreen()
  // Revalida dados da Jolpica a cada transição de status ao vivo (treino/corrida).
  useLiveStatusRefresh()

  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path)

  return (
    <>
      {/* ── Top header ── */}
      <header className="sticky top-0 z-50" style={{ background: 'var(--color-bg)' }}>
        <TickerBar />

        <div className="glass border-b" style={{ borderColor: 'var(--color-border)' }}>
          <div className="w-full max-w-[1800px] mx-auto flex items-center gap-4 px-4 lg:px-6 h-14">
            {/* Logo */}
            <button
              onClick={() => navigate('/')}
              aria-label="F1 Pitwall — início"
              className="flex items-center gap-2.5 flex-shrink-0 group"
            >
              <div
                className="w-7 h-7 rounded flex items-center justify-center flex-shrink-0 transition-opacity group-hover:opacity-85"
                style={{ background: 'var(--color-f1)' }}
              >
                <span className="text-white font-black text-[11px] font-display tracking-tight">F1</span>
              </div>
              <span className="font-display font-bold text-text text-sm tracking-widest uppercase hidden sm:block">
                PITWALL
              </span>
            </button>

            {/* Divider — desktop only */}
            <div className="w-px h-5 hidden md:block" style={{ background: 'var(--color-border-strong)' }} />

            {/* Nav — desktop only (mobile uses bottom bar) */}
            <nav className="hidden md:flex items-center gap-1" role="navigation" aria-label="Navegação principal">
              {NAV.map(({ path, label, icon: Icon }) => {
                const active = isActive(path)
                return (
                  <button
                    key={path}
                    onClick={() => navigate(path)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold leading-none transition-all duration-200 ${
                      active ? '' : 'hover:bg-[#141414]'
                    }`}
                    style={{
                      color: active ? 'var(--color-f1)' : 'var(--color-text-dim)',
                      background: active ? 'rgba(225,6,0,0.08)' : 'transparent',
                    }}
                  >
                    <Icon size={15} strokeWidth={active ? 2.2 : 1.8} className="flex-shrink-0" aria-hidden />
                    <span className="whitespace-nowrap">{label}</span>
                    {active && (
                      <span
                        className="absolute bottom-0 left-3.5 right-3.5 h-px rounded-full"
                        style={{ background: 'var(--color-f1)', opacity: 0.7 }}
                      />
                    )}
                  </button>
                )
              })}
            </nav>

            <div className="flex-1" />
            <LiveSessionBadge />
            <NextRaceCountdown />
            <TextSizeButton />
            {/* "Modo TV" — tela cheia na segunda tela. Escondido onde a
                Fullscreen API não existe (iPhone). */}
            {fsSupported && (
              <button
                onClick={toggleFs}
                aria-pressed={fsActive}
                aria-label={fsActive ? 'Sair do modo TV' : 'Modo TV (tela cheia)'}
                title={fsActive ? 'Sair da tela cheia' : 'Modo TV — tela cheia'}
                className="hidden md:flex items-center justify-center w-8 h-8 rounded-lg transition-colors hover:bg-[#141414]"
                style={{ color: fsActive ? 'var(--color-f1)' : 'var(--color-text-mute)' }}
              >
                {fsActive ? <Minimize2 size={15} strokeWidth={1.9} aria-hidden /> : <Maximize2 size={15} strokeWidth={1.9} aria-hidden />}
              </button>
            )}
            {/* Saúde das fontes — link discreto, desktop only (o menu mobile já
                está cheio com 6 itens). */}
            <button
              onClick={() => navigate('/status')}
              aria-current={isActive('/status') ? 'page' : undefined}
              aria-label="Saúde das fontes"
              title="Saúde das fontes"
              className="hidden md:flex items-center justify-center w-8 h-8 rounded-lg transition-colors hover:bg-[#141414]"
              style={{ color: isActive('/status') ? 'var(--color-f1)' : 'var(--color-text-mute)' }}
            >
              <Activity size={15} strokeWidth={1.9} aria-hidden />
            </button>
            <span className="hidden sm:inline text-[9px] text-text-mute opacity-40 tracking-widest select-none pl-2">by Celso Prada</span>
          </div>

          <div className="h-px" style={{ background: 'linear-gradient(90deg, transparent, var(--color-f1) 50%, transparent)' }} />
        </div>
      </header>

      {/* ── Bottom navigation bar — mobile only ── */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex border-t"
        style={{ background: 'rgba(8,8,8,0.98)', borderColor: 'var(--color-border)', backdropFilter: 'blur(20px)', height: 64 }}
        role="navigation"
        aria-label="Navegação principal"
      >
        {NAV.map(({ path, label, short, icon: Icon }) => {
          const active = isActive(path)
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              aria-current={active ? 'page' : undefined}
              aria-label={label}
              className="relative flex-1 min-w-0 flex flex-col items-center justify-center gap-1 h-full transition-all duration-200 active:scale-95"
              style={{ color: active ? 'var(--color-f1)' : 'var(--color-text-mute)' }}
            >
              {/* Top accent line */}
              <span
                className="absolute top-0 left-1/2 -translate-x-1/2 rounded-full transition-all duration-300"
                style={{
                  width: active ? 28 : 0,
                  height: 2,
                  background: 'var(--color-f1)',
                  opacity: active ? 1 : 0,
                }}
              />

              {/* Icon with pill background */}
              <div
                className="flex items-center justify-center rounded-xl transition-all duration-200"
                style={{
                  width: 36,
                  height: 26,
                  background: active ? 'rgba(225,6,0,0.12)' : 'transparent',
                }}
              >
                <Icon size={18} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
              </div>

              <span
                className="text-[9px] font-semibold leading-none tracking-tight whitespace-nowrap transition-all duration-200"
                style={{ opacity: active ? 1 : 0.55 }}
              >
                {short ?? label}
              </span>
            </button>
          )
        })}
      </nav>
    </>
  )
}
