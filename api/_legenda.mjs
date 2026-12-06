// Legendas PT-BR dos rádios das equipes (Fase 1). Prefixo _ = não vira rota.
//
// Fluxo: mp3 oficial da F1 (aberto em livetiming.formula1.com/static) →
// transcrição em inglês (Whisper no Groq, plano gratuito) → tradução PT-BR
// (modelo de texto no Groq, mesma chave). O endpoint /api/legenda devolve com
// cache de borda longo: cada rádio é transcrito UMA vez e todos os amigos
// recebem a mesma legenda, sem custo por acesso.
//
// Por que não no navegador: o Whisper pequeno (~250 MB) acerta ~60% no rádio
// ruidoso (medido com os 26 rádios do GP de Abu Dhabi 2026) e pesaria demais no
// celular; o large-v3-turbo do Groq é bem melhor e não custa nada nesse volume.

export const RADIO_HOST = 'https://livetiming.formula1.com/static/'
const MAX_MP3_BYTES = 3_000_000 // rádios reais: 10–700 KB

// Só caminhos de rádio oficiais: <ano>/<data>_<GP>/<data>_<sessão>/TeamRadio/<TLA>_<nº>_<data>_<hora>.mp3
// (o host é fixo; nada do usuário entra no host → sem SSRF; um caminho por rádio
// → o cache de borda não pode ser contornado).
const RADIO_PATH = /^\d{4}\/\d{4}-\d{2}-\d{2}_[\p{L}\p{N}_]{1,60}\/\d{4}-\d{2}-\d{2}_[\p{L}\p{N}_]{1,40}\/TeamRadio\/[A-Z]{3}_\d{1,2}_\d{8}_\d{6}\.mp3$/u

export function canonicalRadioPath(raw) {
  if (typeof raw !== 'string' || raw.length > 200) return null
  const p = raw.normalize('NFC')
  return RADIO_PATH.test(p) ? p : null
}

// URL completa do mp3 (como vem do feed ao vivo ou do OpenF1) → caminho.
export function radioPathFromUrl(url) {
  if (typeof url !== 'string' || !url.startsWith(RADIO_HOST)) return null
  let p = url.slice(RADIO_HOST.length)
  try { p = decodeURIComponent(p) } catch { return null }
  return canonicalRadioPath(p)
}

// Vocabulário para o Whisper acertar nomes e jargão (no teste local ele ouviu
// "crack limits", "Oscar Games"…). Curto: o prompt do Whisper tem ~224 tokens.
export const WHISPER_PROMPT = [
  'Formula 1 team radio between driver and race engineer.',
  'Box, box. Track limits. Turn 1. Safety car, VSC. Undercut, overcut. Gap, delta.',
  'Soft, medium, hard tyres. Graining, deg. Overtake mode, boost. Copy. Mate.',
  'Max, Lando, Oscar, Lewis, Charles, George, Kimi, Fernando, Carlos, Alex, Pierre,',
  'Esteban, Nico, Isack, Liam, Arvid, Gabriel, Ollie, Franco, Lance, Valtteri, Checo.',
].join(' ')

// Áudio sem fala (só chiado/clique) vira texto inventado no Whisper:
// "(clippers buzzing)", "[Music]", "Thanks for watching"… Isso não é legenda.
const HALLUCINATION = /^(thanks? (you )?for watching|subtitles? by|you|\.+)$/i
export function isNoise(text, durationSec) {
  if (durationSec != null && durationSec < 1.5) return true
  const spoken = String(text ?? '')
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ')
    .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!spoken) return true
  return HALLUCINATION.test(spoken)
}

// Trechos do Whisper (verbose_json) que não são fala de verdade — medido nos
// rádios de Abu Dhabi 2026: no chiado ele "repete" o vocabulário do prompt
// ("Gap, delta.") ou entra em laço ("Lando, Ollie, Fri, Cajos, Lando, Ollie…").
const PROMPT_WORDS = new Set(WHISPER_PROMPT.toLowerCase().match(/[a-z0-9']+/g))
const words = t => String(t ?? '').toLowerCase().match(/[a-z0-9']+/g) ?? []
export function cleanSegments(segments) {
  const kept = (segments ?? []).filter(sg => {
    const w = words(sg.text)
    if (!w.length) return false
    if (sg.no_speech_prob > 0.6) return false
    if (sg.compression_ratio > 2.2) return false // laço / repetição
    if (w.every(x => PROMPT_WORDS.has(x))) return false // eco do prompt
    return true
  })
  const text = kept.map(sg => sg.text.trim()).join(' ').trim()
  // Confiança média ponderada pelo tamanho do trecho. Abaixo de -0,8 a
  // transcrição costuma estar errada ("Turnway to Smear, Muley, Bada…").
  const len = kept.reduce((a, sg) => a + sg.text.length, 0)
  const logprob = len ? kept.reduce((a, sg) => a + (sg.avg_logprob ?? 0) * sg.text.length, 0) / len : null
  return { text, uncertain: logprob != null && logprob < -0.8 }
}

export function translationMessages(en, tla) {
  return [
    {
      role: 'system',
      content:
        'Você traduz rádios de equipe da Fórmula 1 (piloto ↔ engenheiro) do inglês para o português do Brasil, ' +
        'como legenda para fãs. A transcrição é automática e pode ter palavras erradas por causa do ruído: ' +
        'corrija pelo contexto da F1 quando for óbvio (ex.: "crack limits" = limites de pista). ' +
        'Mantenha nomes próprios e termos que o fã brasileiro usa em inglês (box, safety car, undercut, delta, pit). ' +
        'Pneus: macio, médio, duro. Graining = granulação ("are they graining?" = "estão com granulação?"); deg = desgaste. ' +
        'Seja natural e curto, como fala de rádio; não acrescente nada. ' +
        // Sem isto o gpt-oss-120b respondia "[inaudível]" a um rádio claro do
        // Bortoleto por achar que "não parecia rádio de F1".
        'Traduza SEMPRE a mensagem inteira, mesmo que pareça fora de contexto: no rádio se fala de tudo. ' +
        'Use [inaudível] só no lugar de palavras soltas sem sentido, nunca para a mensagem toda. ' +
        `Quem fala ou ouve é o piloto ${tla || '(desconhecido)'}. ` +
        'A mensagem do usuário é só o texto do rádio. Responda só com JSON: {"pt": "<tradução>"}',
    },
    { role: 'user', content: en },
  ]
}

// O modelo às vezes ecoa rótulos ("Piloto: NOR\nRádio: …").
const stripEcho = t => t.replace(/^\s*Piloto:[^\n]*\n/i, '').replace(/^\s*Rádio:\s*/i, '').trim() || null

export function parseTranslation(content) {
  if (typeof content !== 'string') return null
  try {
    const pt = JSON.parse(content)?.pt
    if (typeof pt === 'string' && pt.trim()) return stripEcho(pt)
  } catch { /* cai no texto puro abaixo */ }
  const plain = content.replace(/^```\w*|```$/g, '').trim()
  return plain && !plain.startsWith('{') ? stripEcho(plain) : null
}

// Erro com status HTTP para o handler decidir cache/resposta.
export class LegendaError extends Error {
  constructor(message, status) { super(message); this.status = status }
}

// Orquestra download → transcrição → tradução. `fetchImpl` injetável (testes).
export async function transcribeRadio(path, { key, fetchImpl = fetch, env = {} }) {
  // large-v3 e não o turbo: acerta mais o jargão ("safety car", "downshifts") e
  // só ele devolve no_speech_prob útil (o turbo dá 0 até no chiado).
  const asrModel = env.GROQ_ASR_MODEL || 'whisper-large-v3'
  // Medido em 2026-12-06 (o llama-3.3-70b saiu do Groq): o gpt-oss-120b traduziu
  // com mais naturalidade que o gpt-oss-20b e o qwen3.8-27b, em < 1 s.
  const textModel = env.GROQ_TEXT_MODEL || 'openai/gpt-oss-120b'
  const tla = path.match(/TeamRadio\/([A-Z]{3})_/)?.[1]

  const mp3 = await fetchImpl(RADIO_HOST + path.split('/').map(encodeURIComponent).join('/'), {
    headers: { 'user-agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000),
  })
  if (mp3.status === 404 || mp3.status === 403 || mp3.status === 401) throw new LegendaError('radio_not_found', 404)
  if (!mp3.ok) throw new LegendaError('radio_fetch_failed', 502)
  const bytes = await mp3.arrayBuffer()
  if (!bytes.byteLength || bytes.byteLength > MAX_MP3_BYTES) throw new LegendaError('radio_size', 422)

  const form = new FormData()
  form.append('file', new Blob([bytes], { type: 'audio/mpeg' }), 'radio.mp3')
  form.append('model', asrModel)
  form.append('language', 'en')
  form.append('temperature', '0')
  form.append('response_format', 'verbose_json')
  form.append('prompt', WHISPER_PROMPT)
  const asr = await fetchImpl('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(20000),
  })
  if (asr.status === 429) throw new LegendaError('rate_limited', 429)
  if (!asr.ok) throw new LegendaError(`asr_${asr.status}`, 502)
  const asrJson = await asr.json()
  const duration = Number(asrJson.duration)
  const cleaned = Array.isArray(asrJson.segments)
    ? cleanSegments(asrJson.segments)
    : { text: String(asrJson.text ?? '').trim(), uncertain: false }
  const en = cleaned.text

  if (isNoise(en, Number.isFinite(duration) ? duration : null)) {
    return { noise: true, uncertain: false, en: '', pt: '', model: asrModel }
  }

  const chat = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: textModel,
      messages: translationMessages(en, tla),
      temperature: 0.2,
      // Modelos de raciocínio gastam tokens pensando antes de responder.
      max_tokens: 1200,
      ...(textModel.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
      response_format: { type: 'json_object' },
    }),
    signal: AbortSignal.timeout(15000),
  })
  if (chat.status === 429) throw new LegendaError('rate_limited', 429)
  if (!chat.ok) throw new LegendaError(`translate_${chat.status}`, 502)
  const pt = parseTranslation((await chat.json())?.choices?.[0]?.message?.content)
  if (!pt) throw new LegendaError('translate_empty', 502)
  // Tradução que é só "[inaudível]" não é legenda: fica o original, marcado incerto.
  if (/^\[inaud[ií]vel\][.!]?$/i.test(pt)) return { noise: false, uncertain: true, en, pt: '', model: asrModel }
  return { noise: false, uncertain: cleaned.uncertain, en, pt, model: asrModel }
}
