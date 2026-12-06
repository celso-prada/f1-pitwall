// Armazenamento PERMANENTE das legendas (Vercel Blob). Prefixo _ = não vira rota.
//
// Por quê: o cache de borda da Vercel não é garantia — pode ser descartado e é
// zerado a cada nova publicação. Sem um registro permanente, um rádio já
// legendado voltava a gastar cota do Groq. Regra agora: o Groq só é chamado
// para rádio INÉDITO; o que já foi transcrito vem do Blob.
//
// Sem BLOB_READ_WRITE_TOKEN (dev, ou store ainda não criado) tudo funciona como
// antes, só sem guardar. Falha do Blob nunca derruba a legenda.

// v1 = pipeline atual (large-v3 + gpt-oss-120b). Se o pipeline melhorar a ponto
// de valer refazer tudo, basta trocar o prefixo.
export const STORE_PREFIX = 'legendas/v1/'
export const storeKey = path => STORE_PREFIX + path.replace(/\.mp3$/, '.json')

export function makeBlobStore(env = {}) {
  if (!env.BLOB_READ_WRITE_TOKEN) return null
  const access = env.LEGENDA_BLOB_ACCESS === 'public' ? 'public' : 'private'
  return {
    async load(path) {
      const { get } = await import('@vercel/blob')
      const r = await get(storeKey(path), { access })
      if (!r || r.statusCode !== 200 || !r.stream) return null
      return JSON.parse(await new Response(r.stream).text())
    },
    async save(path, data) {
      const { put } = await import('@vercel/blob')
      // allowOverwrite: false (padrão) — dois primeiros acessos simultâneos ao
      // mesmo rádio: o segundo put falha e é ignorado; a legenda é a mesma.
      await put(storeKey(path), JSON.stringify(data), {
        access, addRandomSuffix: false, contentType: 'application/json',
      })
    },
  }
}

// Busca a legenda: armazenada → senão transcreve (se houver como) e guarda.
// Devolve { data, origin: 'store' | 'groq' }. `transcribe` = null quando não há
// chave do Groq: aí só serve o que já está guardado.
export async function resolveLegenda(path, { store, transcribe, log = console }) {
  if (store) {
    try {
      const saved = await store.load(path)
      if (saved && typeof saved === 'object') return { data: saved, origin: 'store' }
    } catch (err) { log.warn?.(`[legenda] leitura do Blob falhou: ${err?.message}`) }
  }
  if (!transcribe) return { data: null, origin: 'disabled' }
  const data = await transcribe(path)
  if (store) {
    try { await store.save(path, { ...data, at: new Date().toISOString() }) }
    catch (err) { log.warn?.(`[legenda] gravação no Blob falhou: ${err?.message}`) }
  }
  return { data, origin: 'groq' }
}
