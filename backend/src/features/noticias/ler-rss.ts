import { XMLParser } from 'fast-xml-parser'

export interface ItemRss { titulo: string; url: string; publicadaEm: string; categorias: string[] }

const leitor = new XMLParser({ htmlEntities: true, parseTagValue: false, isArray: nome => nome === 'item' || nome === 'category' })
const texto = (v: unknown): string => String(v && typeof v === 'object' ? (v as Record<string, unknown>)['#text'] ?? '' : v ?? '')
  .replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()

/** Lê só título, endereço, data e categorias. O texto da matéria fica no site dela. */
export function lerRss(xml: string, site: string): ItemRss[] {
  const canal = leitor.parse(xml)?.rss?.channel as { item?: Record<string, unknown>[] } | undefined
  if (!canal) throw new Error('a resposta não é um feed de notícias')
  return (canal.item ?? []).flatMap(i => {
    const [titulo, endereco, quando] = [texto(i.title), texto(i.link), Date.parse(texto(i.pubDate))]
    const url = URL.canParse(endereco) ? new URL(endereco) : null
    // O link vai para a tela, então só vale https do próprio site.
    const doSite = url?.protocol === 'https:' && (url.hostname === site || url.hostname.endsWith(`.${site}`))
    if (!titulo || !doSite || Number.isNaN(quando)) return []
    return [{ titulo, url: url.href, publicadaEm: new Date(quando).toISOString(), categorias: ((i.category ?? []) as unknown[]).map(texto) }]
  })
}
