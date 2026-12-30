package painel.features.indices.service

import painel.features.indices.dto.Ponto
import java.time.LocalDate
import java.time.temporal.ChronoUnit.DAYS

enum class Periodo(val codigo: String, val meses: Long) {
    SEIS_MESES("6m", 6), UM_ANO("1a", 12), CINCO_ANOS("5a", 60), DEZ_ANOS("10a", 120);

    companion object { fun de(codigo: String) = entries.find { it.codigo == codigo } }
}
private const val MAX_PONTOS = 120L

data class Rendimento(val valores: List<Double?>, val variacaoPct: Double, val desde: LocalDate?)

/** Datas iguais para todos, para os gráficos ficarem lado a lado. A última é sempre hoje. */
fun datasDoPeriodo(hoje: LocalDate, periodo: Periodo): List<LocalDate> {
    val inicio = hoje.minusMonths(periodo.meses)
    val dias = DAYS.between(inicio, hoje)
    val passos = minOf(dias, MAX_PONTOS)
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
