import { useNavigate } from 'react-router-dom'
import { Lock, Radio } from 'lucide-react'
import { useLiveTiming } from '../../hooks/useLiveTiming'

// O OpenF1 gratuito BLOQUEIA todo acesso (inclusive sessões passadas) enquanto
// há uma sessão de F1 ao vivo — responde 401 "Live F1 session in progress"
// (constatado no GP de Abu Dhabi 2026). Páginas que dependem dele (Telemetria,
// histórico) ficariam vazias sem explicação. Usa o status do feed oficial que o
// app já consulta (query deduplicada), sem requisição extra.
export function OpenF1LiveNotice({ className = "" }) {
  const { data: live } = useLiveTiming()
  const navigate = useNavigate()
  if (!live?.live) return null
  return (
    <div
      role="status"
      className={`flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 ${className}`}
      style={{ background: 'rgba(234,179,8,0.08)', border: '1px solid rgba(234,179,8,0.35)' }}
    >
      <Lock size={16} className="text-yellow-400 shrink-0" aria-hidden />
      <p className="text-sm text-text flex-1 min-w-[220px] leading-snug">
        Sessão ao vivo em andamento: a fonte destes dados (OpenF1) fica bloqueada até a sessão terminar.
        Depois da bandeirada, tudo volta a aparecer aqui.
      </p>
      <button
        onClick={() => navigate('/live')}
        className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold text-white shrink-0"
        style={{ background: 'var(--color-f1)' }}
      >
        <Radio size={14} aria-hidden /> Acompanhar ao vivo
      </button>
    </div>
  )
}
