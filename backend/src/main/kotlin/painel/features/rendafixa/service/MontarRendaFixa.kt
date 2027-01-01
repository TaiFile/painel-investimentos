package painel.features.rendafixa.service

import painel.common.paraReais
import painel.features.indices.dto.Ponto
import painel.features.rendafixa.dto.Aplicacao
import painel.features.rendafixa.dto.GanhoEmReais
import painel.features.rendafixa.dto.GanhoMensal
import painel.features.rendafixa.dto.Percentuais
import painel.features.rendafixa.dto.RendaFixa
import painel.features.rendafixa.dto.TipoAplicacao
import painel.features.rendafixa.dto.TipoLancamento
import painel.features.rendafixa.repository.LinhaAplicacao
import painel.features.rendafixa.repository.LinhaLancamento
import painel.features.rendafixa.repository.LinhaValor
import java.time.LocalDate
import java.time.YearMonth
import kotlin.math.roundToLong

private const val DIAS = 30
private const val MESES = 12

/** [centavos] com frações: o ganho de um dia pode ser menor que um centavo. */
class Andamento(val centavos: Double, val em: LocalDate, val desde: LocalDate, val ganhos: Map<LocalDate, Double>, /** Sobre quanto cada ganho rendeu. Vazio quando não se sabe. */ val bases: Map<LocalDate, Double> = emptyMap())

/** Função pura. [cdi]: o CDI acumulado, um ponto por dia útil. [precos]: o que o Tesouro publica, pelo id da aplicação. */
fun montarRendaFixa(
    ligada: Boolean, aplicacoes: List<LinhaAplicacao>, valores: List<LinhaValor>, lancamentos: List<LinhaLancamento>, conferidos: List<LinhaValor>, cdi: List<Ponto>, hoje: LocalDate,
    precos: Map<String, List<Ponto>> = emptyMap(),
): RendaFixa {
    val prontas = aplicacoes.mapNotNull { a ->
        val v = valores.filter { it.aplicacao == a.id }
        val l = lancamentos.filter { it.aplicacao == a.id }
        val conferido = conferidos.find { it.aplicacao == a.id }
        val andamento = when (a.tipo) {
            TipoAplicacao.TITULO -> tituloPublicado(a, v, l, precos[a.id].orEmpty(), hoje) ?: titulo(v)
            TipoAplicacao.CONTA -> conta(v, l)
            TipoAplicacao.COFRINHO -> cofrinho(l, conferido, cdi, a.percentualCdi, hoje)
        } ?: return@mapNotNull null
        Triple(a, andamento, conferido?.data)
    }
    val porDia = prontas.flatMap { it.second.ganhos.entries }.groupBy({ it.key }, { it.value }).mapValues { it.value.sum() }.toSortedMap()
    val dia = porDia.keys.lastOrNull()
    val mes = YearMonth.from(hoje)
    fun Map<LocalDate, Double>.noMes(m: YearMonth) = filterKeys { YearMonth.from(it) == m }.values.sum()
    return RendaFixa(
        ligada, reais(prontas.sumOf { it.second.centavos }), dia, reais(dia?.let(porDia::get) ?: 0.0), reais(porDia.noMes(mes)),
        dias = porDia.entries.toList().takeLast(DIAS).map { GanhoEmReais(it.key, reais(it.value)) },
        meses = porDia.keys.map { YearMonth.from(it) }.distinct().takeLast(MESES).map { GanhoMensal(it.toString(), reais(porDia.noMes(it))) },
        aplicacoes = prontas.map { (a, x, conferidoEm) ->
            Aplicacao(a.id, a.tipo.texto, a.instituicao, a.nome, a.taxa, a.vencimento, reais(x.centavos), x.em,
                x.ganhos.keys.maxOrNull(), reais(x.ganhos.maxByOrNull { it.key }?.value ?: 0.0), reais(x.ganhos.noMes(mes)), reais(x.ganhos.filterKeys { it.year == hoje.year }.values.sum()), reais(x.ganhos.values.sum()),
                x.percentuais(hoje), x.ganhos.toSortedMap().entries.toList().takeLast(DIAS).map { GanhoEmReais(it.key, reais(it.value)) }, x.desde,
                a.percentualCdi.takeIf { a.tipo == TipoAplicacao.COFRINHO }, conferidoEm)
        }.sortedByDescending { it.valor })
}

private fun Andamento.percentuais(hoje: LocalDate): Percentuais? {
    if (bases.isEmpty()) return null
    fun entre(dias: Collection<LocalDate>) = (dias.fold(1.0) { nivel, d -> bases[d]?.takeIf { it > 0 }?.let { nivel * (1 + ganhos.getValue(d) / it) } ?: nivel } - 1) * 100
    val dias = ganhos.keys
    return Percentuais(entre(listOf(dias.max())), entre(dias.filter { YearMonth.from(it) == YearMonth.from(hoje) }), entre(dias.filter { it.year == hoje.year }), entre(dias))
}

/** null sem o preço publicado ou sem saber as compras e vendas. Aí vale o que o banco informou em cada leitura. */
private fun tituloPublicado(a: LinhaAplicacao, valores: List<LinhaValor>, lancamentos: List<LinhaLancamento>, precos: List<Ponto>, hoje: LocalDate): Andamento? {
    val ultimo = valores.lastOrNull()?.takeIf { it.quantidade != null } ?: return null
    val historico = HistoricoDoTitulo(ultimo.quantidade!!, lancamentos, precos)
    val conhecido = a.historicoDesde ?: return null
    // Quem comprou depois disso começa a contar na véspera da compra.
    val desde = if (historico.quantidadeEm(conhecido) > 0) conhecido else lancamentos.minOfOrNull { it.data }?.minusDays(1) ?: return null
    val dias = precos.map { it.data }.filter { it > desde && it <= hoje }
    if (dias.isEmpty()) return null
    val rendeu = (listOf(desde) + dias).zipWithNext().associate { (antes, d) -> d to historico.entre(antes, d) }
    return Andamento(ultimo.centavos.toDouble(), ultimo.data, desde, rendeu.mapValues { it.value.ganho * 100 }, rendeu.mapValues { it.value.base * 100 })
}

/** O preço de cada unidade mostra o ganho mesmo quando a pessoa compra ou vende no meio. */
private fun titulo(valores: List<LinhaValor>): Andamento? {
    val ultimo = valores.lastOrNull() ?: return null
    val ganhos = valores.zipWithNext().associate { (antes, v) ->
        v.data to if (antes.quantidade == null || v.quantidade == null) (v.centavos - antes.centavos).toDouble()
        else antes.quantidade * (v.centavos / v.quantidade - antes.centavos / antes.quantidade)
    }
    return Andamento(ultimo.centavos.toDouble(), ultimo.data, valores.first().data, ganhos, valores.zipWithNext().associate { (antes, v) -> v.data to antes.centavos.toDouble() })
}

/** O banco informa cada rendimento. */
private fun conta(valores: List<LinhaValor>, lancamentos: List<LinhaLancamento>): Andamento? {
    val ultimo = valores.lastOrNull() ?: return null
    val ganhos = lancamentos.groupBy { it.data }.mapValues { (_, l) -> l.sumOf { it.centavos }.toDouble() }
    return Andamento(ultimo.centavos.toDouble(), ultimo.data, ganhos.keys.minOrNull() ?: ultimo.data, ganhos)
}

/** O banco só informa o que entrou e saiu. O rendimento é calculado pelo CDI, a partir do valor conferido ou do primeiro depósito. */
fun cofrinho(lancamentos: List<LinhaLancamento>, conferido: LinhaValor?, cdi: List<Ponto>, percentual: Double, hoje: LocalDate): Andamento? {
    val inicio = conferido?.data ?: lancamentos.firstOrNull()?.data ?: return null
    val movimentos = lancamentos.groupBy { it.data }.mapValues { (_, l) -> l.sumOf { if (it.tipo == TipoLancamento.RETIRADA) -it.centavos else it.centavos }.toDouble() }
    // O valor conferido já inclui o que entrou naquele dia.
    var saldo = conferido?.centavos?.toDouble() ?: movimentos.getValue(inicio)
    val rendeNoDia = cdi.zipWithNext().associate { (antes, p) -> p.data to p.nivel / antes.nivel - 1 }
    val ganhos = mutableMapOf<LocalDate, Double>()
    val bases = mutableMapOf<LocalDate, Double>()
    for (dia in generateSequence(inicio.plusDays(1)) { it.plusDays(1) }.takeWhile { it <= hoje }) {
        rendeNoDia[dia]?.let { taxa -> val ganho = maxOf(saldo, 0.0) * taxa * percentual / 100; bases[dia] = maxOf(saldo, 0.0); ganhos[dia] = ganho; saldo += ganho }
        saldo += movimentos[dia] ?: 0.0
    }
    // Saiu mais do que os depósitos conhecidos: havia dinheiro antes do extrato.
    return Andamento(maxOf(saldo, 0.0), hoje, inicio, ganhos, bases)
}

private fun reais(centavos: Double) = paraReais(centavos.roundToLong())
