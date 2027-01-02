package painel.features.rendafixa.service

import painel.common.paraCentavos
import painel.features.atualizacoes.service.diaDoLancamento
import painel.features.rendafixa.dto.TipoAplicacao
import painel.features.rendafixa.dto.TipoLancamento
import painel.features.rendafixa.repository.LinhaAplicacao
import painel.features.rendafixa.repository.LinhaLancamento
import painel.features.rendafixa.repository.LinhaValor
import painel.infrastructure.ContaNoBanco
import painel.infrastructure.DadosDoBanco
import painel.infrastructure.InvestimentoNoBanco
import tools.jackson.databind.JsonNode
import java.time.LocalDate
import java.util.Locale
import kotlin.math.abs

data class Leitura(val aplicacoes: List<LinhaAplicacao>, val valores: List<LinhaValor>, val lancamentos: List<LinhaLancamento>)

// O Mercado Pago escreve "Dinheiro reservado Cofrinho Viagem" e "Dinheiro retirado Cofrinho Viagem".
private val COFRINHO = Regex("""Dinheiro (reservado|retirado) Cofrinho (.+)""", RegexOption.IGNORE_CASE)
private val TITULOS = mapOf("LFT" to "Tesouro Selic", "LTN" to "Tesouro Prefixado", "NTNB PRINC" to "Tesouro IPCA+", "NTNB" to "Tesouro IPCA+ com juros", "NTNF" to "Tesouro Prefixado com juros")

/** Função pura: separa, do que veio do banco, só o que rende sozinho. */
fun lerRendaFixa(dados: DadosDoBanco, hoje: LocalDate): Leitura {
    val partes = dados.contas.map { lerConta(it, hoje) } + dados.investimentos.mapNotNull { lerTitulo(it, hoje) }
    return Leitura(partes.flatMap { it.aplicacoes }, partes.flatMap { it.valores }, partes.flatMap { it.lancamentos })
}

private fun lerConta(c: ContaNoBanco, hoje: LocalDate): Leitura {
    val conta = c.dados.path("id").asString()
    val rendimentos = c.lancamentos.filter { it.texto("description").trim().equals("Rendimentos", ignoreCase = true) && it.texto("type") == "CREDIT" }
        .map { it.lancamento(conta, TipoLancamento.RENDIMENTO) }
    val doCofrinho = c.lancamentos.mapNotNull { l ->
        val (acao, nome) = COFRINHO.matchEntire(l.texto("description").trim())?.destructured ?: return@mapNotNull null
        nome.trim() to l.lancamento("cofrinho:$conta:${nome.trim()}", if (acao.equals("reservado", ignoreCase = true)) TipoLancamento.DEPOSITO else TipoLancamento.RETIRADA)
    }
    val cofrinhos = doCofrinho.distinctBy { it.second.aplicacao }.map { (nome, l) -> LinhaAplicacao(l.aplicacao, TipoAplicacao.COFRINHO, c.instituicao, "Cofrinho $nome") }
    // Conta que nunca rendeu é só conta corrente: fica de fora.
    val rende = rendimentos.isNotEmpty()
    return Leitura(
        cofrinhos + listOfNotNull(LinhaAplicacao(conta, TipoAplicacao.CONTA, c.instituicao, "Saldo em conta").takeIf { rende }),
        listOfNotNull(LinhaValor(conta, hoje, paraCentavos(c.dados.path("balance").asDouble(0.0)), null).takeIf { rende }),
        rendimentos + doCofrinho.map { it.second })
}

private fun lerTitulo(i: InvestimentoNoBanco, hoje: LocalDate): Leitura? {
    val d = i.dados
    val saldo = d.path("balance").asDouble(0.0)
    if (d.texto("type") != "FIXED_INCOME" || saldo <= 0) return null
    val id = d.path("id").asString()
    val nome = d.texto("name").trim()
    val vencimento = d.texto("dueDate").take(10).ifEmpty { null }?.let(LocalDate::parse)
    val quando = d.texto("date").take(10).ifEmpty { null }?.let(LocalDate::parse) ?: hoje
    return Leitura(
        listOf(LinhaAplicacao(id, TipoAplicacao.TITULO, i.instituicao, TITULOS[nome]?.let { "$it ${vencimento?.year ?: ""}".trim() } ?: nome, taxa(d), vencimento, historicoDesde = i.lancamentos?.let { hoje.minusYears(1) })),
        listOf(LinhaValor(id, minOf(quando, hoje), paraCentavos(saldo), d.path("quantity").asDouble(0.0).takeIf { it > 0 })),
        i.lancamentos.orEmpty().mapNotNull { lerCompraOuVenda(it, id) })
}

/** O imposto fica de fora: o painel mostra tudo antes dele. */
private fun lerCompraOuVenda(l: JsonNode, titulo: String): LinhaLancamento? {
    val tipo = when (l.texto("type")) {
        "BUY" -> TipoLancamento.DEPOSITO
        "SELL" -> TipoLancamento.RETIRADA
        "TRANSFER" -> if (l.texto("movementType") == "DEBIT") TipoLancamento.RETIRADA else TipoLancamento.DEPOSITO
        "INTEREST", "AMORTIZATION" -> TipoLancamento.RENDIMENTO
        else -> return null
    }
    return l.lancamento(titulo, tipo).copy(quantidade = l.path("quantity").takeIf { it.isNumber && tipo != TipoLancamento.RENDIMENTO }?.asDouble()?.let(::abs))
}

private fun taxa(d: JsonNode): String? {
    val n = d.path("rate").takeIf { it.isNumber }?.asDouble() ?: return null
    val texto = String.format(Locale.of("pt", "BR"), "%.2f", n)
    return when (d.texto("rateType")) {
        "CDI" -> "$texto% do CDI"
        "SELIC", "IPCA" -> "${d.texto("rateType").let { if (it == "SELIC") "Selic" else it }} + $texto% ao ano"
        else -> "$texto% ao ano"
    }
}

private fun JsonNode.texto(campo: String) = path(campo).asString("")
private fun JsonNode.lancamento(aplicacao: String, tipo: TipoLancamento) =
    LinhaLancamento(path("id").asString(), aplicacao, diaDoLancamento(this), tipo, paraCentavos(abs(path("amount").asDouble(0.0))))
