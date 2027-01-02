package painel.features.meudia.service

import painel.features.indices.dto.Ponto
import painel.features.indices.service.nivelEm
import painel.features.meudia.dto.AtivoNoDia
import painel.features.meudia.dto.MeuDia
import painel.features.meudia.dto.PontoDeAtencao
import painel.features.meudia.dto.TipoDePonto

private const val MUDOU_NO_MES = 10.0
private const val LONGE_DA_MAXIMA = 20.0
private const val CONCENTRADO = 40.0

private fun variacao(de: Double, para: Double) = (para / de - 1) * 100

/** Função pura: quantidade de cada ativo e os preços diários dele. */
fun montarMeuDia(quantidades: Map<String, Double>, precos: Map<String, List<Ponto>>, ibovespa: List<Ponto>?): MeuDia {
    val data = precos.values.maxOfOrNull { it.last().data }
    val doDia = precos.filterValues { it.last().data == data && it.size > 1 }
    val ativos = doDia.map { (ticker, p) ->
        val (antes, agora) = p.takeLast(2).map { it.nivel }
        AtivoNoDia(ticker, variacao(antes, agora), (agora - antes) * quantidades.getValue(ticker))
    }.sortedByDescending { kotlin.math.abs(it.variacao) }
    val antes = doDia.entries.sumOf { (ticker, p) -> p[p.size - 2].nivel * quantidades.getValue(ticker) }
    val soma = ativos.sumOf { it.variacao }
    val ibovDoDia = ibovespa?.takeIf { it.size > 1 && it.last().data == data }?.takeLast(2)?.let { (a, b) -> variacao(a.nivel, b.nivel) }
    return MeuDia(
        data,
        variacao = soma.takeIf { ativos.isNotEmpty() },
        variacaoPct = if (antes > 0) soma / antes * 100 else null,
        ibovespaPct = ibovDoDia,
        ativos,
        pontos = pontosDeAtencao(quantidades, precos),
        semPreco = (quantidades.keys - doDia.keys).sorted(),
    )
}

private fun pontosDeAtencao(quantidades: Map<String, Double>, precos: Map<String, List<Ponto>>): List<PontoDeAtencao> {
    val valores = precos.mapValues { (ticker, p) -> p.last().nivel * quantidades.getValue(ticker) }
    val total = valores.values.sum()
    // Com um ativo só, ou faltando preço de algum, o peso não diz nada.
    val concentracao = if (valores.size < 2 || valores.size < quantidades.size) null else valores.maxBy { it.value }
        .let { (ticker, v) -> PontoDeAtencao(ticker, TipoDePonto.CONCENTRACAO, v / total * 100) }.takeIf { it.pct >= CONCENTRADO }

    val dosPrecos = precos.mapNotNull { (ticker, p) ->
        val (hoje, atual) = p.last()
        val noMes = p.nivelEm(hoje.minusMonths(1))?.let { variacao(it, atual) } ?: return@mapNotNull null
        val daMaxima = variacao(p.filter { it.data > hoje.minusMonths(12) }.maxOf { it.nivel }, atual)
        when { // um aviso por ativo, o mais forte
            noMes <= -MUDOU_NO_MES -> PontoDeAtencao(ticker, TipoDePonto.QUEDA_NO_MES, noMes)
            daMaxima <= -LONGE_DA_MAXIMA -> PontoDeAtencao(ticker, TipoDePonto.LONGE_DA_MAXIMA, daMaxima)
            noMes >= MUDOU_NO_MES -> PontoDeAtencao(ticker, TipoDePonto.ALTA_NO_MES, noMes)
            else -> null
        }
    }.sortedBy { it.pct }
    return listOfNotNull(concentracao) + dosPrecos
}
