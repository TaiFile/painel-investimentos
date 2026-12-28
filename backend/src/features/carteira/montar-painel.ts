import { ErroDePedido } from '../../common/erros.ts'
import { paraReais } from '../../common/dinheiro.ts'
import type { Dados, LinhaCotacao } from './carteira.repository.ts'
import { calcularSaldos, type LinhaOperacao } from './saldos.ts'
import type { Painel, PontoHistorico, Posicao } from './tipos.ts'

const pct = (parte: number, base: number) => (base > 0 ? (parte / base) * 100 : 0)

/** Função pura: recebe o que está no banco e devolve o painel pronto. */
export function montarPainel({ ativos, operacoes, proventos, fechamentos, cotacoes }: Dados, dataPedida?: string): Painel {
  const datas = fechamentos.map(f => f.data)
  if (dataPedida && !datas.includes(dataPedida)) {
    throw new ErroDePedido(`Não há relatório gravado em ${dataPedida}.`)
  }
  const data = dataPedida ?? datas.at(-1) ?? null
  const limite = data ?? '9999-12-31'
  // No relatório mais recente, operações posteriores a ele também contam.
  const limiteOperacoes = dataPedida && dataPedida !== datas.at(-1) ? dataPedida : '9999-12-31'

  const porTicker = new Map(ativos.map(a => [a.ticker, a]))
  const { saldos, lucroRealizado } = calcularSaldos(operacoes.filter(o => o.data <= limiteOperacoes))
  const ultima = new Map<string, LinhaCotacao>()
  for (const c of cotacoes) if (c.data <= limite) ultima.set(c.ticker, c)

  let valor = 0, investido = 0, dia = 0, baseDia = 0
  const semPrecoDoDia: string[] = []
  const posicoes: Posicao[] = []

  for (const [ticker, s] of saldos) {
    if (s.quantidade === 0) continue
    const c = ultima.get(ticker)
    const doDia = c?.data === data
    const v = c ? c.centavos * s.quantidade : null
    const temDia = Boolean(c && doDia && c.centavos_anterior)
    const d = temDia ? (c!.centavos - c!.centavos_anterior!) * s.quantidade : null
    if (!doDia) semPrecoDoDia.push(ticker)
    // Sem preço nenhum, o ativo fica fora do valor e do investido, para o resultado não mentir.
    if (v !== null) { valor += v; investido += s.custo }
    if (d !== null) { dia += d; baseDia += c!.centavos_anterior! * s.quantidade }
    const a = porTicker.get(ticker)!
    posicoes.push({
      ticker, nome: a.nome, classe: a.classe,
      quantidade: s.quantidade,
      custo: paraReais(s.custo),
      precoMedio: paraReais(s.custo / s.quantidade),
      preco: c ? paraReais(c.centavos) : null,
      dataPreco: c?.data ?? null,
      precoAntigo: Boolean(c) && !doDia,
      valor: v === null ? null : paraReais(v),
      diaValor: d === null ? null : paraReais(d),
      diaPct: temDia ? pct(c!.centavos - c!.centavos_anterior!, c!.centavos_anterior!) : null,
      resultado: v === null ? null : paraReais(v - s.custo),
      resultadoPct: v === null ? null : pct(v - s.custo, s.custo),
    })
  }
  posicoes.sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0))

  const fechamento = fechamentos.find(f => f.data === data)
  const recebido = proventos.filter(p => p.data <= limiteOperacoes).reduce((s, p) => s + p.centavos, 0)

  return {
    data, datas,
    valor: paraReais(valor),
    investido: paraReais(investido),
    resultado: paraReais(valor - investido),
    resultadoPct: pct(valor - investido, investido),
    diaValor: baseDia > 0 ? paraReais(dia) : null,
    diaPct: baseDia > 0 ? pct(dia, baseDia) : null,
    ibovespaPct: fechamento?.ibovespa_pct ?? null,
    semPrecoDoDia,
    lucroRealizado: paraReais(lucroRealizado),
    proventos: paraReais(recebido),
    posicoes,
    resumo: fechamento?.resumo ?? null,
    historico: montarHistorico(fechamentos, operacoes, cotacoes),
  }
}

function montarHistorico(fechamentos: Dados['fechamentos'], operacoes: LinhaOperacao[], cotacoes: LinhaCotacao[]): PontoHistorico[] {
  const precos = new Map<string, LinhaCotacao>()
  let i = 0
  return fechamentos.map(({ data, ibovespa_pct }) => {
    while (i < cotacoes.length && cotacoes[i].data <= data) {
      precos.set(cotacoes[i].ticker, cotacoes[i])
      i++
    }
    const { saldos } = calcularSaldos(operacoes.filter(o => o.data <= data))
    let valor = 0, investido = 0, dia = 0, baseDia = 0
    for (const [ticker, s] of saldos) {
      const p = precos.get(ticker)
      if (p === undefined || s.quantidade === 0) continue
      valor += p.centavos * s.quantidade
      investido += s.custo
      if (p.data === data && p.centavos_anterior) {
        dia += (p.centavos - p.centavos_anterior) * s.quantidade
        baseDia += p.centavos_anterior * s.quantidade
      }
    }
    return { data, valor: paraReais(valor), investido: paraReais(investido), diaPct: baseDia > 0 ? pct(dia, baseDia) : null, ibovespaPct: ibovespa_pct }
  })
}
