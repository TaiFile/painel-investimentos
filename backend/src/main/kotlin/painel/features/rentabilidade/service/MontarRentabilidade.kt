package painel.features.rentabilidade.service

import painel.common.paraReais
import painel.features.carteira.repository.LinhaOperacao
import painel.features.carteira.service.calcularSaldos
import painel.features.evolucao.service.valorDosSaldos
import painel.features.indices.dto.Ponto
import painel.features.indices.service.nivelEm
import painel.features.operacoes.dto.TipoOperacao
import painel.features.proventos.dto.Provento
import painel.features.rendafixa.repository.LinhaLancamento
import painel.features.rendafixa.service.Andamento
import painel.features.rendafixa.service.HistoricoDoTitulo
import painel.features.rendafixa.service.Rendeu
import painel.features.rentabilidade.dto.Rentabilidade
import java.time.DayOfWeek
import java.time.LocalDate
import kotlin.math.roundToLong

private const val MESES = 12L

/** Um pedaço da carteira, como a bolsa ou um título. */
interface Parte {
    /** O último dia antes de haver o que calcular. */
    val desde: LocalDate
    val vale: Double
    /** Do fim do dia [antes] ao fim do dia [ate]. */
    fun entre(antes: LocalDate, ate: LocalDate): Rendeu
}

/**
 * Função pura. Junta o rendimento de cada dia, sobre o que havia naquele dia. Assim, depositar ou resgatar
 * não parece ganho nem perda, e dá para comparar com o CDI. É a conta que as corretoras mostram.
 */
fun montarRentabilidade(partes: List<Parte>, cdi: List<Ponto>, hoje: LocalDate): Rentabilidade? {
    val inicio = maxOf(partes.minOfOrNull { it.desde } ?: return null, hoje.minusMonths(MESES))
    val nivelInicial = cdi.nivelEm(inicio) ?: return null
    // O CDI sai com um dia de atraso. Depois do último, valem os dias de semana.
    val depois = generateSequence(cdi.last().data.plusDays(1)) { it.plusDays(1) }.takeWhile { it <= hoje }.filter { it.dayOfWeek < DayOfWeek.SATURDAY }
    val dias = (cdi.map { it.data } + depois).filter { it > inicio && it <= hoje }
    if (dias.isEmpty()) return null
    val datas = listOf(inicio) + dias
    var nivel = 1.0; var ganho = 0.0
    val carteira = mutableListOf(0.0); val ganhos = mutableListOf(0.0)
    for ((antes, dia) in datas.zipWithNext()) {
        val r = partes.map { it.entre(antes, dia) }
        val base = r.sumOf { it.base }
        val doDia = r.sumOf { it.ganho }
        if (base > 0) nivel *= 1 + doDia / base
        ganho += doDia
        carteira += pct(nivel); ganhos += emCentavos(ganho)
    }
    return Rentabilidade(datas, carteira, datas.map { pct(cdi.nivelEm(it)!! / nivelInicial) }, ganhos, emCentavos(partes.sumOf { it.vale }))
}

/** [precos] sem ajuste por rendimento: os rendimentos entram no dia em que caíram na conta. */
class ParteBolsa(private val operacoes: List<LinhaOperacao>, private val proventos: List<Provento>, private val precos: Map<String, List<Ponto>>, hoje: LocalDate) : Parte {
    override val desde: LocalDate = operacoes.minOf { it.data }.minusDays(1)
    override val vale = valorEm(hoje)
    private fun valorEm(data: LocalDate) = valorDosSaldos(calcularSaldos(operacoes.filter { it.data <= data }).porTicker, precos, data)

    override fun entre(antes: LocalDate, ate: LocalDate): Rendeu {
        val movimentos = operacoes.filter { it.data > antes && it.data <= ate }.groupBy { it.tipo }
        fun soma(tipo: TipoOperacao) = paraReais(movimentos[tipo].orEmpty().sumOf { it.centavos })
        val base = valorEm(antes) + soma(TipoOperacao.COMPRA)
        val recebido = proventos.filter { it.data > antes && it.data <= ate }.sumOf { it.valor }
        return Rendeu(base, valorEm(ate) + soma(TipoOperacao.VENDA) + recebido - base)
    }
}

class ParteTitulo(quantidade: Double, override val vale: Double, lancamentos: List<LinhaLancamento>, precos: List<Ponto>, override val desde: LocalDate) : Parte {
    private val historico = HistoricoDoTitulo(quantidade, lancamentos, precos)
    override fun entre(antes: LocalDate, ate: LocalDate) = historico.entre(antes, ate)
}

/** O rendimento já vem calculado pelo CDI. */
class ParteCofrinho(private val andamento: Andamento) : Parte {
    override val desde: LocalDate = andamento.desde
    override val vale = andamento.centavos / 100
    override fun entre(antes: LocalDate, ate: LocalDate): Rendeu {
        val dias = andamento.ganhos.keys.filter { it > antes && it <= ate }
        return Rendeu((dias.firstOrNull()?.let(andamento.bases::get) ?: 0.0) / 100, dias.sumOf { andamento.ganhos.getValue(it) } / 100)
    }
}

private fun pct(nivel: Double) = ((nivel - 1) * 1_000_000).roundToLong() / 10_000.0
private fun emCentavos(n: Double) = (n * 100).roundToLong() / 100.0
