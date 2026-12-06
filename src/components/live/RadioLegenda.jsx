import { useEffect, useRef, useState } from 'react'
import { useLegenda } from '../../api/legenda'

// Só pede a legenda quando o rádio aparece na tela (a lista de uma corrida tem
// dezenas; não faz sentido transcrever o que ninguém rolou até ver).
function useInView(ref) {
  // Sem IntersectionObserver (navegador antigo): considera visível desde já.
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect() } }, { rootMargin: '120px' })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, seen])
  return seen
}

// Legenda automática em PT-BR de um rádio. Sem o recurso ligado no servidor,
// não renderiza nada.
export function RadioLegenda({ url, className = '' }) {
  const ref = useRef(null)
  const inView = useInView(ref)
  const { data, isLoading, isError, error } = useLegenda(url, inView)
  const [showEn, setShowEn] = useState(false)

  if (isError && error?.status === 503) return null
  let body = null
  if (!inView || isLoading) body = <span className="text-text-mute italic">Legendando…</span>
  else if (isError) body = <span className="text-text-mute italic">Legenda indisponível</span>
  else if (data?.noise) body = <span className="text-xs text-text-mute italic">Sem fala (só ruído)</span>
  else if (data) {
    body = (
      <>
        <span className={data.uncertain ? 'text-text-mute' : 'text-text'}>
          {showEn ? data.en : (data.pt || 'Áudio difícil de entender')}
        </span>
        {data.uncertain && (
          <span
            className="ml-2 text-[11px] text-amber-400/90 whitespace-nowrap"
            title="O áudio estava muito ruidoso: a transcrição pode estar errada"
          >
            · legenda incerta
          </span>
        )}
        <button
          type="button"
          onClick={() => setShowEn(v => !v)}
          className="ml-2 text-[11px] text-text-mute underline underline-offset-2 hover:text-text"
          title="Legenda automática: pode errar palavras por causa do ruído do rádio"
        >
          {showEn ? 'ver em português' : 'ver original'}
        </button>
      </>
    )
  }
  return (
    <p ref={ref} className={`text-sm leading-snug ${className}`} lang={showEn ? 'en' : 'pt-BR'} aria-live="polite">
      {body}
    </p>
  )
}
