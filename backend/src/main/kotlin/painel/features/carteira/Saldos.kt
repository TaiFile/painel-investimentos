package painel.features.carteira

import painel.common.ErroDePedido
import painel.common.semZeros
import painel.features.operacoes.TipoOperacao
import java.time.LocalDate

data class LinhaOperacao(val data: LocalDate, val ticker: String, val tipo: TipoOperacao, val quantidade: Double, val centavos: Long)
data class Saldo(val quantidade: Double, val custo: Double)
data class Saldos(val porTicker: Map<String, Saldo>, val lucroRealizado: Double)

private const val RESTO = 1e-9 // sobra de conta com frações

/**
 * Preço médio: a compra soma ao custo; a venda baixa o custo na proporção
 * vendida e não altera o preço médio do que sobrou.
 */
fun calcularSaldos(operacoes: List<LinhaOperacao>): Saldos {
    val saldos = linkedMapOf<String, Saldo>()
    var lucroRealizado = 0.0
    for (op in operacoes) {
        val antes = saldos[op.ticker] ?: Saldo(0.0, 0.0)
        saldos[op.ticker] = if (op.tipo == TipoOperacao.COMPRA) {
            Saldo(antes.quantidade + op.quantidade, antes.custo + op.centavos)
        } else {
            if (op.quantidade > antes.quantidade + RESTO) throw ErroDePedido(
                "Venda de ${op.quantidade.semZeros()} ${op.ticker} em ${op.data}, mas só havia ${antes.quantidade.semZeros()} na carteira.")
            val custoVendido = antes.custo * (op.quantidade / antes.quantidade)
            lucroRealizado += op.centavos - custoVendido
            val sobra = antes.quantidade - op.quantidade
            if (sobra < RESTO) Saldo(0.0, 0.0) else Saldo(sobra, antes.custo - custoVendido)
        }
    }
    return Saldos(saldos, lucroRealizado)
}
