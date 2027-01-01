package painel.features.evolucao.service

import painel.common.paraReais
import painel.features.carteira.repository.LinhaOperacao
import painel.features.carteira.service.calcularSaldos
import painel.features.evolucao.dto.Ganho
import painel.features.evolucao.dto.GanhoNoDia
import painel.features.evolucao.dto.GanhoNoMes
import painel.features.evolucao.dto.Ganhos
import painel.features.evolucao.dto.GanhosDoAtivo
import painel.features.evolucao.dto.ResumoDeGanhos
import painel.features.indices.dto.Ponto
import painel.features.operacoes.dto.TipoOperacao
import painel.features.proventos.dto.Provento
import java.time.LocalDate
import java.time.YearMonth
import kotlin.math.roundToLong

private const val DIAS = 30
private const val MESES = 12L

/** Função pura. [precos] sem ajuste por rendimento: os rendimentos entram no dia em que caíram na conta. */
fun montarGanhos(operacoes: List<LinhaOperacao>, proventos: List<Provento>, precos: Map<String, List<Ponto>>, hoje: LocalDate): Ganhos? {
    val conta = Conta(operacoes.filter { it.ticker in precos }, proventos.filter { it.ticker in precos }, precos)
    val desde = conta.operacoes.minOfOrNull { it.data } ?: return null
    val pregoes = precos.values.flatten().map { it.data }.filter { it in desde..hoje }.distinct().sorted()
    val dia = pregoes.lastOrNull() ?: return null
    // Antes do primeiro pregão não havia nada: o ganho dele parte do zero.
    fun Conta.porDia() = operacoes.minOf { it.data }.let { primeira -> (listOf(primeira.minusDays(1)) + pregoes.filter { it >= primeira }).zipWithNext() }.takeLast(DIAS).map { (antes, d) -> GanhoNoDia(d, entre(antes, d)) }
    val atual = YearMonth.from(hoje)
    val meses = (MESES - 1 downTo 0).map { atual.minusMonths(it) }.filter { it >= YearMonth.from(desde) }
        .map { GanhoNoMes(it.toString(), conta.entre(it.atDay(1).minusDays(1), minOf(it.atEndOfMonth(), hoje))) }
    val anterior = pregoes.getOrNull(pregoes.size - 2) ?: desde.minusDays(1)
    fun Conta.resumo() = ResumoDeGanhos(
        dia = entre(anterior, dia), mes = entre(atual.atDay(1).minusDays(1), hoje),
        ano = entre(LocalDate.of(hoje.year, 1, 1).minusDays(1), hoje), total = entre(LocalDate.MIN, hoje))
    return Ganhos(
        dia, desde, conta.custoEm(hoje), emCentavos(conta.valorEm(hoje)), conta.resumo(), conta.porDia(), meses,
        porAtivo = conta.operacoes.map { it.ticker }.distinct().sorted().map { ticker ->
            val so = conta.so(ticker)
            GanhosDoAtivo(ticker, so.resumo(), so.operacoes.minOf { it.data }, emCentavos(so.proventos.sumOf { it.valor }), so.porDia())
        })
}

private class Conta(val operacoes: List<LinhaOperacao>, val proventos: List<Provento>, val precos: Map<String, List<Ponto>>) {
    fun so(ticker: String) = Conta(operacoes.filter { it.ticker == ticker }, proventos.filter { it.ticker == ticker }, precos)
    private fun saldosEm(data: LocalDate) = calcularSaldos(operacoes.filter { it.data <= data }).porTicker
    fun valorEm(data: LocalDate) = valorDosSaldos(saldosEm(data), precos, data)
    fun custoEm(data: LocalDate) = paraReais(saldosEm(data).values.sumOf { it.custo })

    /** Do fim do dia [antes] ao fim do dia [ate]: quanto o valor mudou, sem contar o dinheiro que entrou ou saiu. */
    fun entre(antes: LocalDate, ate: LocalDate): Ganho {
        val movimentos = operacoes.filter { it.data > antes && it.data <= ate }.groupBy { it.tipo }
        fun soma(tipo: TipoOperacao) = paraReais(movimentos[tipo].orEmpty().sumOf { it.centavos })
        val compras = soma(TipoOperacao.COMPRA)
        val recebido = proventos.filter { it.data > antes && it.data <= ate }.sumOf { it.valor }
        val base = valorEm(antes) + compras
        val ganho = emCentavos(valorEm(ate) + soma(TipoOperacao.VENDA) + recebido - base)
        return Ganho(ganho, if (base == 0.0) 0.0 else ganho / base * 100)
    }
}

private fun emCentavos(n: Double) = (n * 100).roundToLong() / 100.0
