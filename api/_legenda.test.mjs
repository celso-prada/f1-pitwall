import { describe, it, expect } from 'vitest'
import {
  canonicalRadioPath, radioPathFromUrl, isNoise, parseTranslation, transcribeRadio, RADIO_HOST,
} from './_legenda.mjs'

const P = '2026/2026-12-06_Abu_Dhabi_Grand_Prix/2026-12-06_Race/TeamRadio/VER_3_20261206_183212.mp3'

describe('canonicalRadioPath', () => {
  it('aceita caminhos oficiais (inclusive com acento e sprint)', () => {
    expect(canonicalRadioPath(P)).toBe(P)
    expect(canonicalRadioPath('2025/2025-11-09_São_Paulo_Grand_Prix/2025-11-08_Sprint_Qualifying/TeamRadio/BOR_5_20251108_143012.mp3')).not.toBeNull()
  })
  it('recusa qualquer outra coisa', () => {
    for (const bad of [
      '', null, '../etc/passwd', `/${P}`, `${P}?x=1`, P.replace('.mp3', '.wav'),
      P.replace('TeamRadio', 'Other'), '2026/Index.json', `https://evil.com/${P}`,
      P.replace('VER', 'VERS'), P.replace('_Race', '_Ra/ce'),
    ]) expect(canonicalRadioPath(bad)).toBeNull()
  })
})

describe('radioPathFromUrl', () => {
  it('extrai do link oficial (codificado ou não)', () => {
    expect(radioPathFromUrl(RADIO_HOST + P)).toBe(P)
    expect(radioPathFromUrl(RADIO_HOST + '2025/2025-11-09_S%C3%A3o_Paulo_Grand_Prix/2025-11-09_Race/TeamRadio/BOR_5_20251109_143012.mp3'))
      .toBe('2025/2025-11-09_São_Paulo_Grand_Prix/2025-11-09_Race/TeamRadio/BOR_5_20251109_143012.mp3')
  })
  it('outro host → null', () => {
    expect(radioPathFromUrl('https://example.com/static/' + P)).toBeNull()
    expect(radioPathFromUrl(undefined)).toBeNull()
  })
})

describe('isNoise — casos reais do teste local', () => {
  it('chiado e alucinações', () => {
    expect(isNoise('(clippers buzzing)', 3.6)).toBe(true)
    expect(isNoise('(clippers buzzing) [Music]', 44)).toBe(true)
    expect(isNoise('Thanks for watching!', 5)).toBe(true)
    expect(isNoise('qualquer coisa', 0.9)).toBe(true)
    expect(isNoise('', 5)).toBe(true)
  })
  it('fala real passa', () => {
    expect(isNoise('Thank you, thank you', 6.6)).toBe(false)
    expect(isNoise('There is something sharp in my helmet', 12.5)).toBe(false)
    expect(isNoise('Box, box.', null)).toBe(false)
  })
})

describe('parseTranslation', () => {
  it('JSON, texto puro e lixo', () => {
    expect(parseTranslation('{"pt":" Box, box. "}')).toBe('Box, box.')
    expect(parseTranslation('Valeu, pessoal')).toBe('Valeu, pessoal')
    expect(parseTranslation('{"x":1}')).toBeNull()
    expect(parseTranslation(null)).toBeNull()
  })
})

const json = (body, status = 200) => ({ ok: status < 300, status, json: async () => body, arrayBuffer: async () => new ArrayBuffer(8) })

describe('transcribeRadio', () => {
  it('baixa, transcreve com o vocabulário e traduz', async () => {
    const calls = []
    const fetchImpl = async (url, opts) => {
      calls.push({ url, opts })
      if (url.startsWith(RADIO_HOST)) return json(null)
      if (url.endsWith('/audio/transcriptions')) return json({ text: 'Box this lap, box.', duration: 4 })
      return json({ choices: [{ message: { content: '{"pt":"Box nesta volta, box."}' } }] })
    }
    const out = await transcribeRadio(P, { key: 'k', fetchImpl })
    expect(out).toEqual({ noise: false, en: 'Box this lap, box.', pt: 'Box nesta volta, box.', model: 'whisper-large-v3-turbo' })
    expect(calls[1].opts.body.get('prompt')).toMatch(/Track limits/)
    expect(calls[1].opts.headers.authorization).toBe('Bearer k')
    expect(JSON.parse(calls[2].opts.body).messages[1].content).toMatch(/Piloto: VER/)
  })
  it('ruído não gasta tradução', async () => {
    let chats = 0
    const fetchImpl = async url => {
      if (url.startsWith(RADIO_HOST)) return json(null)
      if (url.endsWith('/audio/transcriptions')) return json({ text: '(buzzing)', duration: 3 })
      chats++; return json({})
    }
    expect(await transcribeRadio(P, { key: 'k', fetchImpl })).toMatchObject({ noise: true })
    expect(chats).toBe(0)
  })
  it('mp3 ainda não publicado → 404; limite do Groq → 429', async () => {
    await expect(transcribeRadio(P, { key: 'k', fetchImpl: async () => json(null, 404) })).rejects.toMatchObject({ status: 404 })
    const limited = async url => url.startsWith(RADIO_HOST) ? json(null) : json({}, 429)
    await expect(transcribeRadio(P, { key: 'k', fetchImpl: limited })).rejects.toMatchObject({ status: 429 })
  })
})
