package painel.features.gastos.service

import painel.common.paraReais
import painel.features.gastos.dto.CartaoDeCredito
import painel.features.gastos.dto.Categoria
import painel.features.gastos.dto.ContaFixa
import painel.features.gastos.dto.GastoPorCategoria
import painel.features.gastos.dto.Gastos
import painel.features.gastos.dto.Movimento
import painel.features.gastos.dto.ResumoDoMes
import painel.features.gastos.dto.Ritmo
import painel.features.gastos.dto.TipoMovimento
import painel.features.gastos.repository.LinhaConta
import java.time.LocalDate
import java.time.YearMonth
import java.time.temporal.ChronoUnit
import kotlin.math.abs

const val MESES = 12L

/** Função pura. [pedido] fora do período conhecido vira o mês mais próximo. */
fun montarGastos(ligado: Boolean, contas: List<LinhaConta>, movimentos: List<Classificado>, limites: Map<Categoria, Long>, pedido: YearMonth?, hoje: LocalDate): Gastos {
    val doDiaADia = contas.filter { !it.guarda }
    val porMes = movimentos.groupBy { YearMonth.from(it.linha.data) }
    val atual = YearMonth.from(hoje)
    val primeiro = porMes.keys.minOrNull()
    val meses = if (primeiro == null) emptyList() else generateSequence(maxOf(primeiro, atual.minusMonths(MESES - 1))) { it.plusMonths(1) }.takeWhile { it <= atual }.toList()
    val mes = meses.lastOrNull()?.let { (pedido ?: it).coerceIn(meses.first(), it) }
    val doMes = mes?.let(porMes::get).orEmpty()
    val gastos = doMes.filter { it.tipo == TipoMovimento.GASTO }
    val antes = mes?.minusMonths(1)?.let(porMes::get).orEmpty().filter { it.tipo == TipoMovimento.GASTO }
    // No mês que ainda não acabou, compara só até o mesmo dia.
    val ateODia = if (mes == atual) hoje.dayOfMonth else 31
    val antesPorCategoria = antes.filter { it.linha.data.dayOfMonth <= ateODia }.groupBy { it.categoria!! }
    val porCategoria = gastos.groupBy { it.categoria!! }
    return Gastos(
        ligado, doDiaADia.map { it.instituicao }.distinct(), meses.map { resumir(it, porMes[it].orEmpty()) }, mes?.let { resumir(it, doMes) },
        categorias = (porCategoria.keys + antesPorCategoria.keys + limites.keys).map { c ->
            GastoPorCategoria(c, porCategoria[c].orEmpty().reais(), porCategoria[c].orEmpty().count { it.centavos > 0 }, antesPorCategoria[c].orEmpty().reais(), limites[c]?.let(::paraReais))
        }.sortedByDescending { it.valor },
        ritmo = Ritmo(mes?.let { acumular(gastos, minOf(it.lengthOfMonth(), ateODia)) }.orEmpty(), if (antes.isEmpty()) emptyList() else acumular(antes, mes!!.minusMonths(1).lengthOfMonth())),
        fixas = contasFixas(movimentos.filter { it.tipo == TipoMovimento.GASTO }, hoje),
        cartoes = doDiaADia.filter { it.cartao }.map { CartaoDeCredito(it.instituicao, paraReais(it.usado ?: 0), it.limite?.let(::paraReais), it.vencimento) },
        movimentos = doMes.sortedByDescending { it.linha.data }.map { Movimento(it.linha.id, it.linha.data, it.linha.descricao, it.tipo, paraReais(it.centavos), it.categoria, contas.any { c -> c.cartao && c.id == it.linha.conta }) },
        opcoes = Categoria.entries)
}

private fun List<Classificado>.reais() = paraReais(sumOf { it.centavos })

private fun resumir(mes: YearMonth, movimentos: List<Classificado>): ResumoDoMes {
    fun soma(t: TipoMovimento) = movimentos.filter { it.tipo == t }.sumOf { it.centavos }
    val (entrou, gastou) = soma(TipoMovimento.ENTRADA) to soma(TipoMovimento.GASTO)
    return ResumoDoMes(mes.toString(), paraReais(entrou), paraReais(gastou), paraReais(soma(TipoMovimento.GUARDADO)), paraReais(entrou - gastou))
}

private fun acumular(gastos: List<Classificado>, dias: Int): List<Double> {
    val porDia = gastos.groupBy { it.linha.data.dayOfMonth }
    return (1..dias).runningFold(0L) { soma, d -> soma + porDia[d].orEmpty().sumOf { it.centavos } }.drop(1).map(::paraReais)
}

/** Cobrança parecida, do mesmo lugar, uma vez por mês, em três meses seguidos ou mais. Compra parcelada não conta, porque acaba. */
private fun contasFixas(gastos: List<Classificado>, hoje: LocalDate): List<ContaFixa> = gastos.filter { it.centavos > 0 && it.linha.parcelas == 1 }.groupBy { lugar(it.linha.descricao) }.values.mapNotNull { todas ->
    val porMes = todas.groupBy { YearMonth.from(it.linha.data) }
    val ultima = todas.maxBy { it.linha.data }
    val seguidos = generateSequence(YearMonth.from(ultima.linha.data)) { it.minusMonths(1) }.takeWhile { it in porMes }.take(6).map(porMes::getValue).toList()
    val parecidas = seguidos.all { it.size == 1 && abs(it[0].centavos - ultima.centavos) <= ultima.centavos * 0.15 && abs(it[0].linha.data.dayOfMonth - ultima.linha.data.dayOfMonth).let { d -> minOf(d, 31 - d) } <= 5 }
    if (seguidos.size < 3 || !parecidas || ChronoUnit.DAYS.between(ultima.linha.data, hoje) > 40) null
    else ContaFixa(ultima.linha.descricao, ultima.categoria!!, paraReais(ultima.centavos), ultima.linha.data.dayOfMonth, ultima.linha.data)
}.sortedByDescending { it.valor }
