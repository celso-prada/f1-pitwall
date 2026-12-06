// Tolerância a "piscadas" do feed ao vivo.
//
// O StreamingStatus.json da F1 às vezes vira "Offline" por um instante no meio
// da sessão (visto na volta 56/58 do GP de Abu Dhabi 2026). Sem tolerância, o
// app saía do modo ao vivo, mostrava o histórico e passava a consultar a cada
// 20 s — perdendo justamente o fim da corrida.
//
// Regra: se houve resposta ao vivo há menos de BLIP_MS, uma resposta "não ao
// vivo" que NÃO seja um encerramento explícito (sessionEnded → recentEvent do
// próprio snapshot) mantém o último retrato, marcado como `blip`.
export const BLIP_MS = 45_000

export function applyBlipGuard(lastLive, res, now = Date.now()) {
  if (res?.live) return { res, lastLive: { res, at: now } }
  const recent = lastLive && now - lastLive.at < BLIP_MS
  // Encerramento confirmado pelo próprio feed (sessão finalizada): não segura.
  const confirmedEnd = res?.recentEvent && res?.status === 'Available'
  if (recent && !confirmedEnd) return { res: { ...lastLive.res, blip: true }, lastLive }
  return { res, lastLive: recent ? lastLive : null }
}

// Mantém o poll rápido logo após uma sessão ao vivo (cobre piscadas e o
// período em que o resultado ainda está sendo consolidado).
export function liveRefetchMs(isLive, lastLiveAt, now = Date.now()) {
  if (isLive) return 3000
  if (lastLiveAt && now - lastLiveAt < 120_000) return 3000
  return 20000
}
