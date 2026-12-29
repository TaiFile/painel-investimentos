import type { Fontes } from '../../infrastructure/fontes-externas.ts'
import { classificar, type Tema } from './classificar.ts'
import { lerRss } from './ler-rss.ts'

export interface Noticia { titulo: string; url: string; publicadaEm: string; fonte: string; tema: Tema }

const FEEDS = [
  { id: 'infomoney', fonte: 'InfoMoney', site: 'infomoney.com.br', url: 'https://www.infomoney.com.br/feed/', soCripto: false },
  { id: 'infomoney-bitcoin', fonte: 'InfoMoney', site: 'infomoney.com.br', url: 'https://www.infomoney.com.br/tudo-sobre/bitcoin/feed/', soCripto: true },
  { id: 'investnews', fonte: 'InvestNews', site: 'investnews.com.br', url: 'https://investnews.com.br/feed/', soCripto: false },
  { id: 'livecoins', fonte: 'Livecoins', site: 'livecoins.com.br', url: 'https://livecoins.com.br/feed/', soCripto: true },
]
const DIAS = 15
const POR_TEMA = 40

/** Uma por endereço, da mais nova para a mais antiga. */
function organizar(noticias: Noticia[]) {
  const limite = new Date(Date.now() - DIAS * 86_400_000).toISOString()
  const unicas = new Map(noticias.map(n => [n.url, n]))
  return [...unicas.values()].filter(n => n.publicadaEm > limite).sort((a, b) => b.publicadaEm.localeCompare(a.publicadaEm))
}

export async function listarNoticias(fontes: Fontes) {
  const respostas = await Promise.all(FEEDS.map(f => fontes.comCache<Noticia[]>({
    chave: `noticias:${f.id}`, validadeMin: 20,
    carregar: async (anteriores = []) => {
      const novas = lerRss(await fontes.baixar(f.url), f.site).flatMap(({ categorias, ...i }) => {
        const tema = classificar({ ...i, categorias }, f.soCripto)
        return tema ? [{ ...i, fonte: f.fonte, tema }] : []
      })
      // O feed só traz as 10 últimas; as que já saíram dele continuam aqui por alguns dias.
      return organizar([...anteriores, ...novas]).slice(0, 2 * POR_TEMA)
    },
  })))
  const todas = organizar(respostas.flatMap(r => r?.dados ?? []))
  return {
    noticias: (['brasil', 'bitcoin'] as const).flatMap(t => todas.filter(n => n.tema === t).slice(0, POR_TEMA)),
    falhas: [...new Set(FEEDS.filter((_, i) => !respostas[i] || respostas[i].antigo).map(f => f.fonte))],
  }
}
