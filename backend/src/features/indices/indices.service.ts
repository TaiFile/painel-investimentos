import type { Banco } from '../../infrastructure/banco.ts'
import type { Fontes, Guardado } from '../../infrastructure/fontes-externas.ts'
import { acumular, lerMercadoBitcoin, lerSgs, lerYahoo, type Ponto, somarDias } from './leitores.ts'
import { datasDoPeriodo, mesesAntes, type Periodo, rendimentoNoPeriodo } from './montar-indices.ts'

type Unidade = 'pontos' | 'reais' | 'pct'
interface Indice { id: string; nome: string; detalhe: string; unidade: Unidade; grupo: 'mercado' | 'carteira'; carregar: () => Promise<Ponto[]> }

const HORAS = 60
const br = (data: string) => data.split('-').reverse().join('/')
const segundos = (data: string) => Date.parse(data) / 1000
const hojeSP = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

export function servicoIndices(db: Banco, fontes: Fontes, hoje = hojeSP) {
  const sgs = async (serie: number, desde: string) => lerSgs(await fontes.baixar(
    `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados?formato=json&dataInicial=${br(desde)}&dataFinal=${br(hoje())}`))
  const yahoo = (codigo: string) => async () => lerYahoo(await fontes.baixar(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(codigo)}?range=10y&interval=1d`))
  const bitcoin = async () => {
    const velas = (resolucao: string, desde: string) => fontes.baixar(
      `https://api.mercadobitcoin.net/api/v4/candles?symbol=BTC-BRL&resolution=${resolucao}&from=${segundos(desde)}&to=${segundos(somarDias(hoje(), 1))}`)
    const [semanas, dias] = await Promise.all([velas('1w', mesesAntes(hoje(), 121)), velas('1d', mesesAntes(hoje(), 13))])
    return lerMercadoBitcoin(semanas, dias, hoje())
  }
  // O Banco Central só entrega 10 anos por vez nas séries diárias.
  const dezAnos = () => somarDias(mesesAntes(hoje(), 120), 1)

  const mercado: Indice[] = [
    { id: 'selic', nome: 'Selic', detalhe: 'Juro básico, ao ano', unidade: 'pct', carregar: async () => acumular(await sgs(11, dezAnos()), 'dia') },
    { id: 'ipca', nome: 'IPCA', detalhe: 'Inflação em 12 meses', unidade: 'pct', carregar: async () => acumular(await sgs(433, mesesAntes(hoje(), 122)), 'mes') },
    { id: 'ibovespa', nome: 'Ibovespa', detalhe: 'Principais ações do Brasil', unidade: 'pontos', carregar: yahoo('^BVSP') },
    { id: 'ibrx100', nome: 'IBrX 100', detalhe: 'Pelo ETF BRAX11, que segue o índice', unidade: 'reais', carregar: yahoo('BRAX11.SA') },
    { id: 'bitcoin', nome: 'Bitcoin', detalhe: 'Em reais', unidade: 'reais', carregar: bitcoin },
    { id: 'dolar', nome: 'Dólar', detalhe: 'Comercial, em reais', unidade: 'reais', carregar: yahoo('BRL=X') },
    { id: 'sp500', nome: 'S&P 500', detalhe: 'EUA em reais, pelo ETF IVVB11', unidade: 'reais', carregar: yahoo('IVVB11.SA') },
  ].map(i => ({ ...i, grupo: 'mercado' }) as Indice)

  /** Vêm do banco, para a lista de ativos da pessoa nunca ficar escrita no código. */
  async function daCarteira(): Promise<Indice[]> {
    const r = await db.query<{ ticker: string; nome: string }>(
      `SELECT a.ticker, a.nome FROM ativos a JOIN operacoes o ON o.ticker = a.ticker
       GROUP BY a.ticker, a.nome HAVING sum(CASE o.tipo WHEN 'compra' THEN o.quantidade ELSE -o.quantidade END) > 0 ORDER BY a.ticker`)
    return r.rows.map(a => ({ id: a.ticker, nome: a.ticker, detalhe: a.nome, unidade: 'reais', grupo: 'carteira', carregar: yahoo(`${a.ticker}.SA`) }))
  }

  const pontosDe = (i: Indice) => fontes.comCache({ chave: `indice:${i.id}`, validadeMin: 3 * HORAS, carregar: i.carregar })
  const metaSelic = () => fontes.comCache({
    chave: 'taxa:selic', validadeMin: 12 * HORAS,
    // A série da meta já traz dias futuros; por isso o limite em hoje.
    carregar: async () => (await sgs(432, somarDias(hoje(), -10))).at(-1)![1],
  })
  const cdiAoAno = () => fontes.comCache({
    chave: 'taxa:cdi', validadeMin: 12 * HORAS,
    carregar: async () => ((1 + (await sgs(12, somarDias(hoje(), -15))).at(-1)![1] / 100) ** 252 - 1) * 100,
  })
  const ultimos12Meses = (p: Ponto[]) => (p.length > 12 ? (p.at(-1)![1] / p.at(-13)![1] - 1) * 100 : null)

  return {
    async listar(periodo: Periodo) {
      const datas = datasDoPeriodo(hoje(), periodo)
      const todos = [...mercado, ...await daCarteira()]
      const respostas: (Guardado<Ponto[]> | null)[] = []
      // De 4 em 4, para não disparar dezenas de pedidos de uma vez.
      for (let i = 0; i < todos.length; i += 4) respostas.push(...await Promise.all(todos.slice(i, i + 4).map(pontosDe)))
      const selic = await metaSelic()

      const indices = todos.flatMap(({ carregar: _, ...i }, n) => {
        const g = respostas[n]
        const r = g && rendimentoNoPeriodo(g.dados, datas)
        if (!g || !r) return []
        const atual = i.id === 'selic' ? selic?.dados ?? null : i.id === 'ipca' ? ultimos12Meses(g.dados) : g.dados.at(-1)![1]
        return [{ ...i, atual, data: g.dados.at(-1)![0], antigo: g.antigo, ...r }]
      })
      const achados = new Set(indices.map(i => i.id))
      return { periodo, datas, indices, falhas: todos.filter(i => !achados.has(i.id)).map(i => i.nome) }
    },
    /** Referências de hoje, em % ao ano, para as calculadoras. */
    async taxas() {
      const [selic, cdi, ipca] = await Promise.all([metaSelic(), cdiAoAno(), pontosDe(mercado[1])])
      return { selic: selic?.dados ?? null, cdi: cdi?.dados ?? null, ipca12m: ipca ? ultimos12Meses(ipca.dados) : null }
    },
  }
}
