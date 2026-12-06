import { describe, it, expect, vi } from 'vitest'
import { resolveLegenda, storeKey, makeBlobStore } from './_legendaStore.mjs'

const P = '2026/2026-12-06_Abu_Dhabi_Grand_Prix/2026-12-06_Race/TeamRadio/VER_3_20261206_183212.mp3'
const LEG = { noise: false, uncertain: false, en: 'Thank you, mate.', pt: 'Obrigado, parceiro.', model: 'whisper-large-v3' }
const memStore = () => {
  const m = new Map()
  return { m, load: vi.fn(async p => m.get(p) ?? null), save: vi.fn(async (p, d) => { m.set(p, d) }) }
}
const quiet = { warn: () => {} }

describe('resolveLegenda — Groq só para rádio inédito', () => {
  it('inédito: transcreve uma vez e guarda; depois vem do armazenamento', async () => {
    const store = memStore()
    const transcribe = vi.fn(async () => LEG)
    const a = await resolveLegenda(P, { store, transcribe })
    const b = await resolveLegenda(P, { store, transcribe })
    const c = await resolveLegenda(P, { store, transcribe })
    expect(a).toMatchObject({ origin: 'groq', data: LEG })
    expect(b.origin).toBe('store')
    expect(c.data).toMatchObject(LEG)
    expect(transcribe).toHaveBeenCalledTimes(1)
    expect(store.m.get(P).at).toMatch(/^\d{4}-/)
  })
  it('sem chave do Groq: serve o que já está guardado', async () => {
    const store = memStore()
    store.m.set(P, LEG)
    expect(await resolveLegenda(P, { store, transcribe: null })).toMatchObject({ origin: 'store', data: LEG })
    expect((await resolveLegenda(P + 'x', { store, transcribe: null })).origin).toBe('disabled')
  })
  it('falha do armazenamento não derruba a legenda', async () => {
    const store = { load: async () => { throw new Error('blob fora') }, save: async () => { throw new Error('blob fora') } }
    expect(await resolveLegenda(P, { store, transcribe: async () => LEG, log: quiet })).toMatchObject({ origin: 'groq', data: LEG })
  })
  it('erro do Groq não é guardado', async () => {
    const store = memStore()
    const boom = Object.assign(new Error('rate_limited'), { status: 429 })
    await expect(resolveLegenda(P, { store, transcribe: async () => { throw boom } })).rejects.toBe(boom)
    expect(store.save).not.toHaveBeenCalled()
  })
  it('sem armazenamento configurado: funciona como antes', async () => {
    expect(makeBlobStore({})).toBeNull()
    expect((await resolveLegenda(P, { store: null, transcribe: async () => LEG })).origin).toBe('groq')
  })
})

describe('storeKey', () => {
  it('versão no prefixo e .json', () => {
    expect(storeKey(P)).toBe('legendas/v1/2026/2026-12-06_Abu_Dhabi_Grand_Prix/2026-12-06_Race/TeamRadio/VER_3_20261206_183212.json')
  })
})
