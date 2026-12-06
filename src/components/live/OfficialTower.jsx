import { motion, AnimatePresence } from 'framer-motion'
import { Star } from 'lucide-react'
import { tyreOf, LAP_TONE_COLOR } from '../../utils/live'
import { MiniSectors } from './MiniSectors'

// Ordem pensada para o celular: o essencial (posição, piloto, gap ao líder,
// intervalo e última volta) cabe nos ~310px úteis SEM rolar. Pneu, melhor
// volta, setores e velocidade ficam à direita, na rolagem horizontal. A coluna
// do piloto é fixa (sticky) para não perder quem é quem ao rolar.
// As larguras ficam em index.css (.tower-grid) porque crescem junto com o
// tamanho de texto escolhido no botão "A".
const GRID = 'grid items-center tower-grid'
const STICKY = 'sticky left-0 z-10'
const STICKY_BG = { background: 'var(--color-surface)' }

function Tyre({ compound, age }) {
  if (!compound) return <span className="text-text-mute text-xs">—</span>
  const t = tyreOf(compound)
  return (
    <span className="inline-flex items-center gap-1">
      <span
        className="num inline-flex items-center justify-center rounded-full text-[10px] font-bold shrink-0"
        style={{ width: 18, height: 18, border: `2px solid ${t.color}`, color: t.color }}
      >{t.label}</span>
      {age != null && <span className="num text-[10px] text-text-mute">{age}v</span>}
    </span>
  )
}

function lastLapColor(ll) {
  if (ll.overallBest) return LAP_TONE_COLOR.overall
  if (ll.personalBest) return LAP_TONE_COLOR.personal
  return 'var(--color-text)'
}

function Row({ d, onSelect, dropZone, isFollowed }) {
  const dim = d.knockedOut || d.retired || d.stopped
  return (
    <motion.button
      layout
      onClick={() => onSelect?.(d)}
      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
      className={`w-full ${GRID} px-2 py-1.5 rounded-md text-left hover:bg-surface-2/60 transition-colors`}
      style={{
        opacity: dim ? 0.45 : 1,
        borderLeft: `3px solid ${d.color}`,
        background: dropZone && !d.knockedOut ? 'rgba(239,68,68,0.07)' : undefined,
      }}
    >
      {/* Pos + piloto (fixo na rolagem horizontal) */}
      <span className={`flex items-center gap-1.5 sm:gap-2 min-w-0 h-full ${STICKY}`} style={STICKY_BG}>
        <span className="num text-sm font-bold text-text-mute w-5 text-right shrink-0">{d.pos === 999 ? '–' : d.pos}</span>
        {isFollowed && <Star size={10} className="fill-current shrink-0" style={{ color: 'var(--color-f1)' }} aria-hidden />}
        <span className="font-display font-bold text-sm text-text truncate">{d.tla}</span>
        {d.inPit && <span className="num text-[9px] px-1 rounded bg-amber-500/20 text-amber-400 font-bold shrink-0">BOX</span>}
        {d.pitOut && <span className="num text-[9px] px-1 rounded bg-sky-500/20 text-sky-400 font-bold shrink-0">OUT</span>}
      </span>

      {/* Gap ao líder */}
      <span className="num text-xs text-right tabular-nums whitespace-nowrap" style={{ color: d.gapToLeader ? 'var(--color-text)' : 'var(--color-text-mute)' }}>
        {(d.gapToLeader || '—').replace(/^LAPS? (\d+)$/i, 'Volta $1')}
      </span>

      {/* Intervalo para o carro da frente */}
      <span className="num text-xs text-text-dim text-right tabular-nums">{/^LAPS? /i.test(d.gapToAhead ?? '') ? '—' : (d.gapToAhead || '—')}</span>

      {/* Última volta */}
      <span className="num text-sm text-right tabular-nums font-semibold" style={{ color: lastLapColor(d.lastLap) }}>
        {d.lastLap.value || '—'}
      </span>

      {/* Pneu */}
      <span className="flex justify-center"><Tyre compound={d.tyre} age={d.tyreAge} /></span>

      {/* Melhor volta */}
      <span className="num text-xs text-right tabular-nums text-text-mute">{d.bestLap || '—'}</span>

      {/* Minisetores */}
      <span className="flex justify-center px-1"><MiniSectors sectors={d.sectors} /></span>

      {/* Speed trap */}
      <span className="num text-[11px] text-right tabular-nums" style={{ color: d.speedTrapBest ? LAP_TONE_COLOR.overall : 'var(--color-text-mute)' }}>
        {d.speedTrap || '—'}
      </span>
    </motion.button>
  )
}

// Linha de corte da quali: Q1 elimina abaixo de P15, Q2 abaixo de P10.
function cutAfterFor(part) {
  if (part === 1) return 15
  if (part === 2) return 10
  return null
}

export function OfficialTower({ drivers, part, partLabel, onSelect, followed }) {
  if (!drivers?.length) return <div className="text-text-mute text-sm py-6 text-center">Sem dados de cronometragem.</div>
  const cutAfter = cutAfterFor(part)

  // Pilotos fixados (ROADMAP 2.4): preservam a ordem de tela e aparecem numa
  // faixa destacada no topo, mesmo que estejam lá embaixo no grid.
  const followSet = new Set((followed ?? []).map(String))
  const pinned = followSet.size ? drivers.filter(d => followSet.has(String(d.num))) : []

  return (
    // Rolagem horizontal: toque no celular, barra no PC.
    <div className="overflow-x-auto overscroll-x-contain">
      <div className="min-w-[720px] sm:min-w-[820px]">
        {pinned.length > 0 && (
          <div
            className="mb-1.5 rounded-md p-1"
            style={{ background: 'rgba(225,6,0,0.05)', border: '1px solid rgba(225,6,0,0.18)' }}
          >
            <div className="flex items-center gap-1.5 px-2 pt-0.5 pb-1">
              <Star size={10} className="fill-current" style={{ color: 'var(--color-f1)' }} aria-hidden />
              <span className="num text-[9px] uppercase tracking-widest font-bold" style={{ color: 'var(--color-f1)' }}>
                Seguindo
              </span>
            </div>
            {pinned.map(d => <Row key={`pin-${d.num}`} d={d} onSelect={onSelect} />)}
          </div>
        )}

        {/* Cabeçalho de colunas */}
        <div className={`${GRID} px-2 pb-1.5 mb-1 border-b border-white/5 text-[9px] uppercase tracking-widest text-text-mute font-semibold`}>
          <span className={STICKY} style={STICKY_BG}>Piloto</span>
          <span className="text-right">Líder</span>
          <span className="text-right">Int</span>
          <span className="text-right">Última</span>
          <span className="text-center">Pneu</span>
          <span className="text-right">Melhor</span>
          <span className="text-center">Setores</span>
          <span className="text-right">Vmáx</span>
        </div>

        <AnimatePresence initial={false}>
          {drivers.map(d => (
            <div key={d.num}>
              <Row d={d} onSelect={onSelect} dropZone={cutAfter != null && d.pos > cutAfter} isFollowed={followSet.has(String(d.num))} />
              {cutAfter != null && d.pos === cutAfter && (
                <div className="flex items-center gap-2 my-1 px-2 select-none">
                  <span className="h-px flex-1 bg-red-500/40" />
                  <span className="num text-[9px] uppercase tracking-widest text-red-400 font-bold">▼ Eliminação {partLabel}</span>
                  <span className="h-px flex-1 bg-red-500/40" />
                </div>
              )}
            </div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}
