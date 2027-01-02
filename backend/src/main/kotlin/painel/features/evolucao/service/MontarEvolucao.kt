package painel.features.evolucao.service

import painel.common.paraReais
import painel.features.carteira.repository.LinhaOperacao
import painel.features.carteira.service.Saldo
import painel.features.carteira.service.calcularSaldos
import painel.features.evolucao.dto.Evolucao
import painel.features.evolucao.dto.RendimentoNoMes
import painel.features.indices.dto.Ponto
import painel.features.indices.service.nivelEm
import painel.features.operacoes.dto.TipoOperacao
import java.time.LocalDate
import java.time.YearMonth

/** Função pura. [precos]: o preço de mercado de cada ativo, sem ajuste por rendimento. */
fun montarEvolucao(operacoes: List<LinhaOperacao>, precos: Map<String, List<Ponto>>, indice: List<Ponto>?, datas: List<LocalDate>): Evolucao {
    val comPreco = operacoes.filter { it.ticker in precos }
    val saldos = datas.map { d -> calcularSaldos(comPreco.filter { it.data <= d }).porTicker }
    return Evolucao(
        datas,
        valor = datas.zip(saldos) { d, s -> valorDosSaldos(s, precos, d) },
        colocado = saldos.map { s -> paraReais(s.values.sumOf { it.custo }) },
        comparado = indice?.let { seguirIndice(comPreco, it, datas) },
        semPreco = operacoes.map { it.ticker }.distinct().filter { it !in precos }.sorted(),
    )
}

/** Antes do primeiro preço conhecido, vale o primeiro. */
fun valorDosSaldos(saldos: Map<String, Saldo>, precos: Map<String, List<Ponto>>, data: LocalDate) =
    saldos.entries.sumOf { (ticker, saldo) -> saldo.quantidade * precos.getValue(ticker).let { it.nivelEm(data) ?: it.first().nivel } }

private fun seguirIndice(operacoes: List<LinhaOperacao>, indice: List<Ponto>, datas: List<LocalDate>): List<Double>? {
    // Cada compra vira cotas do índice no dia dela; cada venda tira as cotas daquele valor.
    val cotas = operacoes.map { op ->
        val nivel = indice.nivelEm(op.data) ?: return null
        op.data to paraReais(op.centavos) / nivel * (if (op.tipo == TipoOperacao.COMPRA) 1 else -1)
    }
    return datas.map { d -> cotas.filter { it.first <= d }.sumOf { it.second } * (indice.nivelEm(d) ?: return null) }
}

/** Os últimos 12 meses, do mais antigo ao atual. [ajustados]: preços que já consideram os rendimentos. */
fun rendimentoPorMes(ajustados: List<Ponto>, hoje: LocalDate): List<RendimentoNoMes> = (11L downTo 0).mapNotNull { atras ->
    val mes = YearMonth.from(hoje).minusMonths(atras)
    if (ajustados.last().data < mes.atDay(1)) return@mapNotNull null
    val antes = ajustados.nivelEm(mes.atDay(1).minusDays(1)) ?: return@mapNotNull null
    RendimentoNoMes(mes.toString(), (ajustados.nivelEm(mes.atEndOfMonth())!! / antes - 1) * 100)
}
