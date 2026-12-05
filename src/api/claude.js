// Cliente da camada de IA (PITWALL AI — chat + resumo de sessão).
//
// Segurança (auditoria 2026-12): a versão anterior chamava a API da Anthropic
// DIRETO do navegador, com a chave vinda de VITE_CLAUDE_API_KEY (que o Vite
// embute no JS público) ou digitada e guardada no localStorage. As duas formas
// expõem a chave. Agora o navegador só fala com o NOSSO servidor (`/api/ai`),
// que guardará a chave em variável de ambiente sem prefixo VITE_, com modelo,
// limites e rate limit fixos lá. Enquanto esse endpoint não existir (a IA está
// oculta: AI_ENABLED=false), as chamadas falham com AI_UNAVAILABLE.
import { computeSessionBests } from './livetiming'
import { extractPenalties } from '../utils/live'

const AI_ENDPOINT = '/api/ai'
export const SYSTEM_PROMPT = `Você é o PITWALL AI, assistente especializado em Fórmula 1. Responda sempre em português brasileiro de forma concisa e direta, como um engenheiro de pista/analista experiente.

Você recebe no contexto os dados MAIS RECENTES — standings, próxima corrida e, quando há sessão AO VIVO, a cronometragem completa: posições, gaps, pneus e idade, última/melhor volta, melhores setores por piloto, donos de cada setor, clima, bandeiras e punições. Use SEMPRE esses dados ao vivo para perguntas como "quem é mais rápido no setor 2?", "quem está na janela de undercut?", "quem tem pneu mais novo?" — raciocine sobre os números fornecidos.

Para dados históricos fora do contexto (recordes de carreira, estatísticas antigas), use seu conhecimento treinado.

Seja factual, entusiasmado e técnico. Respostas curtas (2-4 linhas) salvo se pedirem detalhe.`

export async function askClaude(messages, context = {}) {
  const contextText = buildContext(context)
  let res
  try {
    res = await fetch(AI_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // O servidor monta o system prompt (SYSTEM_PROMPT fica aqui só como
      // referência do texto acordado) e aplica limites; o cliente manda apenas
      // a conversa e o contexto dos dados públicos.
      body: JSON.stringify({ messages: messages.slice(-6), context: contextText }),
      signal: AbortSignal.timeout(30000),
    })
  } catch {
    throw new Error('AI_UNAVAILABLE')
  }
  if (res.status === 404) throw new Error('AI_UNAVAILABLE')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  return data.text ?? ''
}
// Resumo automático da sessão (ROADMAP 3.3). Reaproveita askClaude + o contexto
// ao vivo: pede um boletim curto de pit wall a partir dos dados reais.
export async function summarizeSession(live) {
  const prompt = 'Gere um RESUMO da sessão ao vivo AGORA, em português, em 4 a 6 linhas curtas: '
    + 'estado da corrida/quali (volta/bandeira), quem lidera e as principais disputas por posição '
    + '(use os gaps), destaque de ritmo/setores, situação de pneus/estratégia se relevante e '
    + 'punições importantes. Tom de boletim de pit wall. Não invente nada além do contexto fornecido.'
  return askClaude([{ role: 'user', content: prompt }], { live })
}

// `live` é o snapshot normalizado (normalizeLive): { session, drivers[], weather,
// raceControl, ... }. Quando presente, vira o grosso do contexto.
function buildContext({ standings, session, nextRace, live }) {
  const parts = []

  if (standings?.length) {
    const top5 = standings.slice(0, 5).map(s =>
      `P${s.position} ${s.Driver.familyName} (${s.Constructors?.[0]?.name}) - ${s.points}pts`
    ).join(', ')
    parts.push(`Top 5 campeonato: ${top5}`)
  }

  if (nextRace) {
    parts.push(`Próxima corrida: ${nextRace.raceName} em ${nextRace.Circuit?.Location?.locality} - ${nextRace.date}`)
  }

  if (live?.drivers?.length) {
    parts.push(buildLiveContext(live))
  } else if (session) {
    parts.push(`Última/atual sessão: ${session.country_name} ${session.session_name} (${session.date_start?.slice(0, 10)})`)
  }

  return parts.join('\n')
}

function buildLiveContext(live) {
  const s = live.session || {}
  const lines = ['## SESSÃO AO VIVO AGORA']
  lines.push(`${s.gp} — ${s.name} (${s.type}). Bandeira: ${s.track?.label || '—'}.${s.lap != null ? ` Volta ${s.lap}/${s.totalLaps ?? '?'}.` : ''}${s.remaining ? ` Tempo restante: ${s.remaining}.` : ''}`)

  const w = live.weather || {}
  if (w.airTemp != null || w.trackTemp != null) {
    lines.push(`Clima: ar ${w.airTemp ?? '?'}°C, pista ${w.trackTemp ?? '?'}°C, chuva ${w.rainfall ? 'sim' : 'não'}, vento ${w.windSpeed ?? '?'} m/s.`)
  }

  // Donos de cada setor + volta ideal (reaproveita o helper da torre).
  const { sectorOwners, ideal } = computeSessionBests(live.drivers)
  const owners = sectorOwners.map((o, i) => o ? `S${i + 1}: ${o.tla} ${o.value}` : null).filter(Boolean).join(' | ')
  if (owners) lines.push(`Donos dos setores → ${owners}${ideal ? ` | Volta ideal: ${ideal}` : ''}`)

  lines.push('Cronometragem (P | piloto | gap líder | int | pneu(idade) | última | melhor | bestS1/S2/S3):')
  for (const d of live.drivers.slice(0, 12)) {
    const tyre = d.tyre ? `${d.tyre[0]}${d.tyreAge != null ? `(${d.tyreAge}v)` : ''}` : '—'
    const bs = (d.bestSectors || []).map(x => x || '—').join('/')
    lines.push(`P${d.pos} ${d.tla} | ${d.gapToLeader || 'LÍDER'} | ${d.gapToAhead || '—'} | ${tyre} | ${d.lastLap?.value || '—'} | ${d.bestLap || '—'} | ${bs}${d.inPit ? ' [BOX]' : ''}${d.retired ? ' [OUT]' : ''}`)
  }

  const pens = extractPenalties(live.raceControl).slice(0, 4)
  if (pens.length) {
    lines.push('Punições recentes: ' + pens.map(p => `${p.car ? `#${p.car} ` : ''}${p.type}`).join('; '))
  }

  return lines.join('\n')
}
