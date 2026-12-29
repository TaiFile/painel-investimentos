import type { Baixar } from '../../src/infrastructure/fontes-externas.ts'

const DIA = 86_400_000
const dias = (n: number, passo = 1) => Array.from({ length: Math.floor(n / passo) }, (_, i) => Date.now() - (n - (i + 1) * passo) * DIA)
const br = (t: number) => new Date(t).toISOString().slice(0, 10).split('-').reverse().join('/')

/** Mesmo formato das respostas reais, com valores inventados. */
export const yahoo = (precos: (number | null)[], fim = Date.now()) => JSON.stringify({ chart: { result: [{
  meta: { gmtoffset: -10800 },
  timestamp: precos.map((_, i) => Math.floor((fim - (precos.length - 1 - i) * DIA) / 1000)),
  indicators: { quote: [{ close: precos }], adjclose: [{ adjclose: precos }] },
}], error: null } })
export const yahooVazio = JSON.stringify({ chart: { result: null, error: { code: 'Not Found', description: 'No data found' } } })

export const rss = (itens: { titulo: string; link: string; quando?: Date; categorias?: string[] }[]) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>Site</title><link>https://x</link>${itens.map(i => `
<item><title>${i.titulo}</title><link>${i.link}</link><dc:creator><![CDATA[Fulano]]></dc:creator>
<pubDate>${(i.quando ?? new Date(Date.now() - 3_600_000)).toUTCString()}</pubDate>
${(i.categorias ?? []).map(c => `<category><![CDATA[${c}]]></category>`).join('')}
<description><![CDATA[<p><img src="https://x/y.png" />Texto</p>]]></description></item>`).join('')}</channel></rss>`

const infomoney = rss([
  { titulo: 'Ibovespa sobe &#8220;de leve&#8221;', link: 'https://www.infomoney.com.br/mercados/a/', categorias: ['Mercados'] },
  { titulo: 'Guerra em algum lugar', link: 'https://www.infomoney.com.br/mundo/b/', categorias: ['Mundo'] },
])
const livecoins = rss([
  { titulo: 'Bitcoin cai no fim do ano', link: 'https://livecoins.com.br/c/', categorias: ['BTCBRL', 'Notícias'] },
  { titulo: 'Outra moeda lança rede', link: 'https://livecoins.com.br/d/', categorias: ['BTCBRL', 'Notícias'] },
])

const PADRAO: [RegExp, () => string][] = [
  [/sgs\.432/, () => JSON.stringify([{ data: br(Date.now()), valor: '13.75' }])],
  [/sgs\.433/, () => JSON.stringify(Array.from({ length: 24 }, (_, i) => {
    const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 24 + i)
    return { data: br(d.getTime()), valor: '0.5' }
  }))],
  [/sgs\.(11|12)\//, () => JSON.stringify(dias(400).map(t => ({ data: br(t), valor: '0.05' })))],
  [/mercadobitcoin.*resolution=1w/, () => JSON.stringify({ t: dias(3700, 7).map(t => Math.floor(t / 1000)), c: dias(3700, 7).map(() => '1000.0') })],
  [/mercadobitcoin.*resolution=1d/, () => JSON.stringify({ t: dias(395).map(t => Math.floor(t / 1000)), c: dias(395).map((_, i) => String(1000 + i)) })],
  [/finance\.yahoo/, () => yahoo(Array.from({ length: 400 }, (_, i) => 100 + i / 4))],
  [/livecoins/, () => livecoins],
  [/infomoney.*bitcoin/, () => rss([])],
  [/infomoney/, () => infomoney],
  [/investnews/, () => rss([{ titulo: 'Tesouro muda regra', link: 'https://investnews.com.br/e/', categorias: ['Economia'] }])],
]

/** Responde sem rede. `trocas` muda ou derruba (null) os endereços que casarem. */
export function internetFalsa(trocas: [RegExp, string | null][] = []) {
  const pedidos: string[] = []
  const baixar: Baixar = async url => {
    pedidos.push(url)
    const troca = trocas.find(([r]) => r.test(url))
    if (troca) { if (troca[1] === null) throw new Error('fora do ar'); return troca[1] }
    const resposta = PADRAO.find(([r]) => r.test(url))
    if (!resposta) throw new Error(`endereço inesperado: ${url}`)
    return resposta[1]()
  }
  return { baixar, pedidos, trocas }
}
