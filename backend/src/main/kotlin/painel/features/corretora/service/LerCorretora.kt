package painel.features.corretora.service

import painel.common.Classe
import painel.common.paraCentavos
import painel.features.ativos.service.classificar
import painel.features.atualizacoes.service.diaDoLancamento
import painel.features.corretora.dto.Negocio
import painel.features.corretora.dto.PosicaoNaCorretora
import painel.features.operacoes.dto.TipoOperacao
import painel.infrastructure.DadosDoBanco
import tools.jackson.databind.JsonNode
import java.time.LocalDate

data class LeituraDaCorretora(val posicoes: List<PosicaoNaCorretora>, val negocios: List<Negocio>)

// O F no fim é do mercado fracionário: PETR4F é a mesma PETR4. Opções não têm este formato.
private val CODIGO = Regex("""([A-Z][A-Z0-9]{3}\d{1,2})F?""")

/** Função pura: do que veio do banco, só o que é da bolsa. O mesmo ativo em duas corretoras soma. */
fun lerCorretora(dados: DadosDoBanco, hoje: LocalDate): LeituraDaCorretora {
    val daBolsa = dados.investimentos.filter { it.dados.texto("type") in setOf("EQUITY", "ETF") }.mapNotNull { i ->
        CODIGO.matchEntire(i.dados.texto("code").ifEmpty { i.dados.texto("name") }.trim().uppercase())?.let { it.groupValues[1] to i }
    }.groupBy({ it.first }, { it.second })
    return LeituraDaCorretora(
        daBolsa.map { (ticker, partes) ->
            val dia = partes.mapNotNull { p -> p.dados.texto("date").take(10).ifEmpty { null }?.let(LocalDate::parse) }.minOrNull() ?: hoje
            PosicaoNaCorretora(ticker, partes.firstNotNullOfOrNull { it.dados.texto("issuer").trim().ifEmpty { null } } ?: ticker, classe(ticker, partes.first().dados), partes.sumOf { it.dados.path("quantity").asDouble(0.0) }, minOf(dia, hoje))
        },
        daBolsa.flatMap { (ticker, partes) -> partes.flatMap { it.lancamentos.orEmpty() }.mapNotNull { lerNegocio(it, ticker, hoje) } })
}

private fun lerNegocio(l: JsonNode, ticker: String, hoje: LocalDate): Negocio? {
    val tipo = when (l.texto("type")) { "BUY" -> TipoOperacao.COMPRA; "SELL" -> TipoOperacao.VENDA; else -> return null }
    val quantidade = l.path("quantity").asDouble(0.0)
    val valor = l.path("amount").asDouble(0.0).takeIf { it > 0 } ?: (l.path("value").asDouble(0.0) * quantidade)
    val id = l.texto("id")
    val dia = diaDoLancamento(l)
    if (id.isEmpty() || quantidade <= 0 || valor <= 0 || dia > hoje) return null
    return Negocio(id, ticker, tipo, dia, quantidade, paraCentavos(valor))
}

private fun classe(ticker: String, d: JsonNode) = when {
    d.texto("subtype") == "REAL_ESTATE_FUND" -> Classe.FUNDO_IMOBILIARIO
    // Alguns ETFs chegam como ação e sem emissor.
    d.texto("type") == "ETF" || (ticker.endsWith("11") && d.texto("issuer").isBlank()) -> Classe.ETF
    else -> classificar(d.texto("issuer"))
}

private fun JsonNode.texto(campo: String) = path(campo).asString("")
