import type { AddressInfo } from 'node:net'
import { describe, expect, onTestFinished, test, vi } from 'vitest'
import { criarApp } from '../../src/app.ts'
import { criarFontes } from '../../src/infrastructure/fontes-externas.ts'
import { bancoDeTeste } from '../apoio/banco-de-teste.ts'
import { internetFalsa, rss, yahoo } from '../apoio/internet-falsa.ts'

vi.spyOn(console, 'error').mockImplementation(() => {})

async function subir(trocas: [RegExp, string | null][] = []) {
  const db = await bancoDeTeste()
  const internet = internetFalsa(trocas)
  const abrir = () => {
    const servidor = criarApp(db, internet.baixar).listen(0, '127.0.0.1')
    onTestFinished(() => new Promise<void>(ok => { servidor.close(() => ok()); servidor.closeAllConnections() }))
    const pronto = new Promise(ok => servidor.once('listening', ok))
    return async (caminho: string) => {
      if (!servidor.listening) await pronto
      const r = await fetch(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api${caminho}`)
      return { status: r.status, corpo: await r.json() as any }
    }
  }
  return { db, ...internet, ler: abrir(), reiniciar: abrir }
}
const vencer = (db: Awaited<ReturnType<typeof bancoDeTeste>>) => db.query("UPDATE cache_externo SET atualizado_em = now() - interval '2 days'")

describe('índices', () => {
  test('traz os do mercado e os ativos que a pessoa tem, e não os que já vendeu', async () => {
    const { db, ler, pedidos } = await subir()
    await db.query("INSERT INTO ativos (ticker, nome, classe) VALUES ('TEST3', 'Empresa Teste', 'Ação'), ('VEND3', 'Vendida', 'Ação')")
    await db.query(`INSERT INTO operacoes (data, ticker, tipo, quantidade, centavos) VALUES
      ('2026-01-05', 'TEST3', 'compra', 1, 100), ('2026-01-05', 'VEND3', 'compra', 1, 100), ('2026-01-06', 'VEND3', 'venda', 1, 100)`)
    const { status, corpo } = await ler('/indices?periodo=1a')
    expect(status).toBe(200)
    expect(corpo.falhas).toEqual([])
    expect(corpo.indices.map((i: any) => i.id)).toEqual(['selic', 'ipca', 'ibovespa', 'ibrx100', 'bitcoin', 'dolar', 'sp500', 'TEST3'])
    for (const i of corpo.indices) expect(i.valores, i.id).toHaveLength(corpo.datas.length)
    const [selic, ipca, ibovespa] = corpo.indices
    expect(selic).toMatchObject({ atual: 13.75, unidade: 'pct', antigo: false, desde: null })
    expect(ipca.atual).toBeCloseTo(6.17, 1) // 0,5% ao mês por 12 meses
    expect(ibovespa).toMatchObject({ grupo: 'mercado', unidade: 'pontos' })
    expect(pedidos.some(u => u.includes('TEST3.SA'))).toBe(true)
    expect(pedidos.some(u => u.includes('VEND3'))).toBe(false)
  })
  test('uma fonte fora do ar não derruba as outras', async () => {
    const { ler } = await subir([[/BVSP/, null], [/mercadobitcoin/, '<html>erro</html>']])
    const { status, corpo } = await ler('/indices')
    expect(status).toBe(200)
    expect(corpo.falhas).toEqual(['Ibovespa', 'Bitcoin'])
    expect(corpo.indices).toHaveLength(5)
  })
  test('tudo fora do ar ainda responde, e as taxas vêm nulas', async () => {
    const { ler } = await subir([[/./, null]])
    expect((await ler('/indices')).corpo).toMatchObject({ indices: [], falhas: { length: 7 } })
    expect((await ler('/taxas')).corpo).toEqual({ selic: null, cdi: null, ipca12m: null })
  })
  test('taxas anualizadas para as calculadoras', async () => {
    const { ler } = await subir()
    const { corpo } = await ler('/taxas')
    expect(corpo.selic).toBe(13.75)
    expect(corpo.cdi).toBeCloseTo(13.42, 1) // 0,05% ao dia em 252 dias úteis
  })
  test('recusa período desconhecido', async () => {
    const { ler } = await subir()
    expect((await ler('/indices?periodo=99a')).status).toBe(400)
  })
})

describe('cache', () => {
  test('não busca de novo dentro da validade, nem depois de reiniciar o backend', async () => {
    const { ler, reiniciar, pedidos } = await subir()
    await ler('/indices')
    const n = pedidos.length
    await ler('/indices?periodo=5a')
    await reiniciar()('/indices')
    expect(pedidos).toHaveLength(n)
  })
  test('vencido e com a fonte fora do ar, mostra o último e avisa', async () => {
    const { db, ler, trocas } = await subir()
    await ler('/indices')
    await vencer(db)
    trocas.push([/BVSP/, null])
    const { corpo } = await ler('/indices')
    expect(corpo.indices.find((i: any) => i.id === 'ibovespa').antigo).toBe(true)
    expect(corpo.indices.find((i: any) => i.id === 'dolar').antigo).toBe(false)
  })
  test('vencido e com a fonte no ar, troca pelo novo', async () => {
    const { db, ler, trocas } = await subir()
    await ler('/indices')
    await vencer(db)
    trocas.push([/BVSP/, yahoo([10, 77])])
    expect((await ler('/indices')).corpo.indices.find((i: any) => i.id === 'ibovespa').atual).toBe(77)
  })
  test('pedidos iguais ao mesmo tempo viram um, e uma falha não é repetida em seguida', async () => {
    const db = await bancoDeTeste()
    const fontes = criarFontes(db)
    let vezes = 0
    const ok = { chave: 'a', validadeMin: 1, carregar: async () => { vezes++; return 1 } }
    await Promise.all([fontes.comCache(ok), fontes.comCache(ok), fontes.comCache(ok)])
    expect(vezes).toBe(1)
    const ruim = { chave: 'b', validadeMin: 1, carregar: async (): Promise<number> => { vezes++; throw new Error('x') } }
    expect(await fontes.comCache(ruim)).toBeNull()
    expect(await fontes.comCache(ruim)).toBeNull()
    expect(vezes).toBe(2)
  })
})

describe('notícias', () => {
  test('separa Brasil de bitcoin e descarta o resto', async () => {
    const { ler } = await subir()
    const { corpo } = await ler('/noticias')
    expect(corpo.falhas).toEqual([])
    expect(corpo.noticias.map((n: any) => [n.tema, n.fonte, n.titulo]).sort()).toEqual([
      ['bitcoin', 'Livecoins', 'Bitcoin cai no fim do ano'],
      ['brasil', 'InfoMoney', 'Ibovespa sobe “de leve”'],
      ['brasil', 'InvestNews', 'Tesouro muda regra'],
    ])
  })
  test('guarda as que já saíram do feed e joga fora as velhas', async () => {
    const { db, ler, trocas } = await subir()
    await ler('/noticias')
    await vencer(db)
    trocas.push([/infomoney\.com\.br\/feed/, rss([
      { titulo: 'Dólar cai', link: 'https://www.infomoney.com.br/novo/', categorias: ['Mercados'] },
      { titulo: 'Bolsa de um mês atrás', link: 'https://www.infomoney.com.br/velho/', categorias: ['Mercados'], quando: new Date(Date.now() - 30 * 86_400_000) },
    ])])
    const titulos = (await ler('/noticias')).corpo.noticias.map((n: any) => n.titulo)
    expect(titulos).toContain('Dólar cai')
    expect(titulos).toContain('Ibovespa sobe “de leve”')
    expect(titulos).not.toContain('Bolsa de um mês atrás')
  })
  test('site fora do ar aparece como falha e os outros continuam', async () => {
    const { ler } = await subir([[/livecoins/, null]])
    const { status, corpo } = await ler('/noticias')
    expect(status).toBe(200)
    expect(corpo.falhas).toEqual(['Livecoins'])
    expect(corpo.noticias).toHaveLength(2)
  })
})
