import { ErroDePedido } from '../../common/erros.ts'

export interface LinhaOperacao {
  data: string
  ticker: string
  tipo: 'compra' | 'venda'
  quantidade: number
  centavos: number
}
interface Saldo { quantidade: number; custo: number }

/**
 * Preço médio: a compra soma ao custo; a venda baixa o custo na proporção
 * vendida e não altera o preço médio do que sobrou.
 */
export function calcularSaldos(operacoes: LinhaOperacao[]) {
  const saldos = new Map<string, Saldo>()
  let lucroRealizado = 0
  for (const op of operacoes) {
    const s = saldos.get(op.ticker) ?? { quantidade: 0, custo: 0 }
    if (op.tipo === 'compra') {
      s.quantidade += op.quantidade
      s.custo += op.centavos
    } else {
      if (op.quantidade > s.quantidade + 1e-9) {
        throw new ErroDePedido(
          `Venda de ${op.quantidade} ${op.ticker} em ${op.data}, mas só havia ${s.quantidade} na carteira.`)
      }
      const custoVendido = s.custo * (op.quantidade / s.quantidade)
      lucroRealizado += op.centavos - custoVendido
      s.quantidade -= op.quantidade
      s.custo -= custoVendido
      if (s.quantidade < 1e-9) { s.quantidade = 0; s.custo = 0 }
    }
    saldos.set(op.ticker, s)
  }
  return { saldos, lucroRealizado }
}
