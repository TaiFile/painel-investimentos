package painel.features.indices.service

import painel.features.indices.dto.Ponto
import tools.jackson.databind.json.JsonMapper
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneOffset

// Cada função transforma a resposta de uma fonte em pontos, do mais antigo ao mais novo.
private val json = JsonMapper()
private fun dia(segundos: Long) = Instant.ofEpochSecond(segundos).atZone(ZoneOffset.UTC).toLocalDate()
private fun <T> List<T>.ouFalha() = ifEmpty { error("a resposta veio sem dados") }

/** Banco Central (SGS): [{ data: "01/11/2026", valor: "0.36" }] */
fun lerSgs(texto: String): List<Ponto> = json.readTree(texto).mapNotNull { l ->
    val (d, m, a) = l.path("data").asString().split("/").map(String::toInt)
    l.path("valor").asString().toDoubleOrNull()?.let { Ponto(LocalDate.of(a, m, d), it) }
}.ouFalha()

/** Transforma taxas diárias (%) no valor de R$ 100 que rendessem essa taxa. */
fun acumularPorDia(taxas: List<Ponto>) = acumular(taxas) { it }
/** Igual, com taxas mensais: a do mês só está completa no último dia dele. */
fun acumularPorMes(taxas: List<Ponto>) = acumular(taxas) { YearMonth.from(it).atEndOfMonth() }

private fun acumular(taxas: List<Ponto>, quando: (LocalDate) -> LocalDate) =
    taxas.runningFold(Ponto(taxas.first().data.minusDays(1), 100.0)) { antes, t -> Ponto(quando(t.data), antes.nivel * (1 + t.nivel / 100)) }

/**
 * Yahoo Finance. O preço ajustado já considera dividendos e desdobramentos; o outro, só desdobramentos.
 * O preço do último pregão pode chegar primeiro só no resumo da resposta.
 */
fun lerYahoo(texto: String, ajustados: Boolean = true): List<Ponto> {
    val r = json.readTree(texto).path("chart").path("result").path(0)
    val indicadores = r.path("indicators")
    val precos = indicadores.path("adjclose").path(0).path("adjclose").takeIf { ajustados && it.isArray } ?: indicadores.path("quote").path(0).path("close")
    val resumo = r.path("meta")
    val fuso = resumo.path("gmtoffset").asLong(0)
    val pontos = r.path("timestamp").mapIndexedNotNull { i, t ->
        precos.path(i).asDouble(0.0).takeIf { it > 0 }?.let { dia(t.asLong() + fuso) to it }
    }.toMap().map { (data, preco) -> Ponto(data, preco) }.ouFalha() // o último preço de cada dia vence
    val ultimo = Ponto(dia(resumo.path("regularMarketTime").asLong(0) + fuso), resumo.path("regularMarketPrice").asDouble(0.0))
    return if (ultimo.nivel > 0 && ultimo.data > pontos.last().data) pontos + ultimo else pontos
}

/** Mercado Bitcoin: velas semanais para o passado e diárias para o último ano. */
fun lerMercadoBitcoin(semanal: String, diario: String, hoje: LocalDate): List<Ponto> {
    fun ler(texto: String, diasAteFechar: Long): List<Ponto> {
        val v = json.readTree(texto)
        return v.path("t").mapIndexed { i, t -> Ponto(dia(t.asLong()).plusDays(diasAteFechar), v.path("c").path(i).asString().toDouble()) }.filter { it.nivel > 0 }
    }
    val dias = ler(diario, 0).ouFalha()
    // A data da vela é a da abertura; o preço de fechamento da semana é de 6 dias depois.
    return ler(semanal, 6).filter { it.data < dias.first().data } + dias.filter { it.data <= hoje }
}

private const val GRAMAS_POR_ONCA = 31.1034768

/** Dólares por onça viram reais por grama, com o dólar do mesmo dia ou o último antes dele. */
fun ouroPorGrama(oncas: List<Ponto>, dolar: List<Ponto>): List<Ponto> =
    oncas.mapNotNull { p -> dolar.nivelEm(p.data)?.let { Ponto(p.data, p.nivel * it / GRAMAS_POR_ONCA) } }.ouFalha()
