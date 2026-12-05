import { useCallback, useSyncExternalStore } from 'react'

// Tamanho do texto (acessibilidade, público 50+). Três níveis, guardados no
// aparelho e aplicados como atributo no <html> — o CSS (index.css) faz o resto.
export const TEXT_SIZES = [
  { id: 'normal', label: 'Texto normal' },
  { id: 'grande', label: 'Texto grande' },
  { id: 'enorme', label: 'Texto muito grande' },
]
const KEY = 'texto'
const listeners = new Set()

function read() {
  try {
    const v = localStorage.getItem(KEY)
    return TEXT_SIZES.some(s => s.id === v) ? v : 'normal'
  } catch { return 'normal' }
}

// Chamado em main.jsx ANTES do primeiro render (sem "piscar" no tamanho errado).
export function applyStoredTextSize() {
  const v = read()
  if (v === 'normal') delete document.documentElement.dataset.texto
  else document.documentElement.dataset.texto = v
}

function write(v) {
  try { localStorage.setItem(KEY, v) } catch { /* modo privado: só nesta visita */ }
  if (v === 'normal') delete document.documentElement.dataset.texto
  else document.documentElement.dataset.texto = v
  listeners.forEach(l => l())
}

export function useTextSize() {
  const size = useSyncExternalStore(
    cb => { listeners.add(cb); return () => listeners.delete(cb) },
    () => document.documentElement.dataset.texto || 'normal',
  )
  const cycle = useCallback(() => {
    const i = TEXT_SIZES.findIndex(s => s.id === size)
    write(TEXT_SIZES[(i + 1) % TEXT_SIZES.length].id)
  }, [size])
  const current = TEXT_SIZES.find(s => s.id === size) ?? TEXT_SIZES[0]
  return { size, label: current.label, cycle }
}
