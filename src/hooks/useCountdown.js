import { useState, useEffect } from 'react'
import { getCountdown } from '../utils/format'

export function useCountdown(targetDate) {
  const [countdown, setCountdown] = useState(() => getCountdown(targetDate))

  useEffect(() => {
    // Recalcula já na troca de alvo (inclusive para null — ex.: temporada
    // encerrada), senão o valor do alvo anterior ficava congelado na tela.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCountdown(getCountdown(targetDate))
    if (!targetDate) return
    const timer = setInterval(() => {
      setCountdown(getCountdown(targetDate))
    }, 1000)
    return () => clearInterval(timer)
  }, [targetDate])

  return countdown
}
