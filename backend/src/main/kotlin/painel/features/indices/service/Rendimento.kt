package painel.features.indices.service

import painel.features.indices.dto.Ponto
import java.time.LocalDate
import java.time.temporal.ChronoUnit.DAYS
import kotlin.math.pow

enum class Periodo(val codigo: String, val meses: Long) {
    UM_MES("1m", 1), SEIS_MESES("6m", 6), UM_ANO("1a", 12), CINCO_ANOS("5a", 60), DEZ_ANOS("10a", 120);

    companion object { fun de(codigo: String) = entries.find { it.codigo == codigo } }
}
private const val MAX_PONTOS = 120L

data class Rendimento(val valores: List<Double?>, val variacaoPct: Double, val desde: LocalDate?)

/** Datas iguais para todos, para os gráficos ficarem lado a lado. A última é sempre hoje. */
fun datasDoPeriodo(hoje: LocalDate, periodo: Periodo) = datasEntre(hoje.minusMonths(periodo.meses), hoje)

fun datasEntre(inicio: LocalDate, hoje: LocalDate, maximo: Long = MAX_PONTOS): List<LocalDate> {
    val dias = DAYS.between(inicio, hoje)
    if (dias <= 0) return listOf(hoje)
    val passos = minOf(dias, maximo)
    return (0..passos).map { inicio.plusDays(Math.round(dias * it / passos.toDouble())) }
}

/** O último nível conhecido naquele dia. null se os dados começam depois. */
fun List<Ponto>.nivelEm(data: LocalDate): Double? {
    val i = binarySearchBy(data) { it.data }
    return getOrNull(if (i >= 0) i else -i - 2)?.nivel
}

/** Quanto rendeu, em %, desde o começo do período. */
fun rendimentoNoPeriodo(pontos: List<Ponto>, datas: List<LocalDate>): Rendimento? {
    val primeira = pontos.first().data
    val ultima = pontos.last().data
    // Fim de semana e feriado atrasam o primeiro preço em alguns dias. Mais que isso, faltam dados.
    val completo = primeira <= datas.first().plusDays(10)
    val niveis = datas.mapIndexed { n, d -> pontos.nivelEm(d) ?: pontos.first().nivel.takeIf { n == 0 && completo } }
    val base = niveis.firstNotNullOfOrNull { it } ?: return null
    // Depois do último dado (o IPCA sai com atraso), a linha para em vez de seguir reta.
    val fim = datas.indexOfFirst { it >= ultima }
    val valores = niveis.mapIndexed { k, n -> n?.takeUnless { fim in 0..<k && datas[k] > ultima.plusDays(7) }?.let { (it / base - 1) * 100 } }
    return Rendimento(valores, (pontos.last().nivel / base - 1) * 100, primeira.takeUnless { completo })
}

/** Do penúltimo dado ao último, em %. */
fun List<Ponto>.ultimaVariacao(): Double? = if (size > 1) (last().nivel / this[size - 2].nivel - 1) * 100 else null

/** Desfaz o acúmulo: a taxa, em %, que valia em cada data. [vezesNoAno] leva a taxa diária para o ano; 1 a deixa como está. */
fun List<Ponto>.taxasEm(datas: List<LocalDate>, vezesNoAno: Int): List<Double?> = datas.map { d ->
    val i = binarySearchBy(d) { it.data }.let { if (it >= 0) it else -it - 2 }
    // Duas casas, como a taxa é divulgada: sem isso, o resto da conta viraria um gráfico tremido.
    if (i < 1) null else Math.round(((this[i].nivel / this[i - 1].nivel).pow(vezesNoAno) - 1) * 10_000) / 100.0
}
