package painel.features.corretora.service

import painel.features.corretora.dto.Negocio
import painel.features.operacoes.dto.TipoOperacao
import java.time.LocalDate
import java.time.temporal.ChronoUnit.DAYS
import kotlin.math.abs
import kotlin.math.roundToLong

/** Uma operação que já está no painel, vinda da B3 ou lançada à mão. */
data class NoPainel(val id: Int, val ticker: String, val tipo: TipoOperacao, val data: LocalDate, val quantidade: Double, val centavos: Long)
data class NovaOperacaoDaCorretora(val ticker: String, val tipo: TipoOperacao, val data: LocalDate, val quantidade: Double, val centavos: Long)
/** [iguais]: as operações do painel que são estes negócios. [nova]: o que falta lançar. */
data class Casado(val transacoes: List<String>, val iguais: List<Int>, val nova: NovaOperacaoDaCorretora?)

private const val RESTO = 1e-6 // sobra de conta com frações
/** Quem lança à mão costuma arredondar o preço. */
private const val TOLERANCIA = 0.03

/**
 * Função pura. Junta os negócios do mesmo dia, porque a corretora pode partir uma ordem em várias e a B3 mostra uma só,
 * e procura cada um no painel. A B3 usa a data da liquidação, então a operação pode estar até uma semana depois.
 */
fun casarNegocios(negocios: List<Negocio>, noPainel: List<NoPainel>): List<Casado> {
    val livres = noPainel.toMutableList()
    val grupos = negocios.groupBy { Triple(it.ticker, it.tipo, it.data) }.values
        .map { g -> Grupo(g.map { it.transacao }, NovaOperacaoDaCorretora(g[0].ticker, g[0].tipo, g[0].data, g.sumOf { it.quantidade }, g.sumOf { it.centavos })) }
        .sortedBy { it.tudo.data }
    // Primeiro o que é claramente igual, para um negócio não tomar a operação de outro.
    for (tolerancia in listOf(0.0, TOLERANCIA)) for (g in grupos.filter { it.iguais.isEmpty() }) {
        livres.filter { g.podeSer(it) && abs(it.quantidade - g.tudo.quantidade) < RESTO && abs(it.centavos - g.tudo.centavos) <= g.tudo.centavos * tolerancia + 1 }
            .minByOrNull { abs(DAYS.between(g.tudo.data, it.data)) }?.let { g.iguais += it; livres -= it }
    }
    // Depois, o que está no painel em pedaços ou só em parte.
    for (g in grupos.filter { it.iguais.isEmpty() }) {
        var falta = g.tudo.quantidade
        for (op in livres.filter(g::podeSer).sortedBy { it.data }) if (op.quantidade <= falta + RESTO) { g.iguais += op; livres -= op; falta -= op.quantidade }
    }
    return grupos.map { g ->
        val falta = g.tudo.quantidade - g.iguais.sumOf { it.quantidade }
        val valor = (g.tudo.centavos * falta / g.tudo.quantidade).roundToLong()
        Casado(g.transacoes, g.iguais.map { it.id }, g.tudo.copy(quantidade = falta, centavos = valor).takeIf { falta > RESTO })
    }
}

private class Grupo(val transacoes: List<String>, val tudo: NovaOperacaoDaCorretora) {
    val iguais = mutableListOf<NoPainel>()
    fun podeSer(o: NoPainel) = o.ticker == tudo.ticker && o.tipo == tudo.tipo && o.data in tudo.data.minusDays(1)..tudo.data.plusDays(7)
}
