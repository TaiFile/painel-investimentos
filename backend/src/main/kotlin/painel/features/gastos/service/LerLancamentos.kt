package painel.features.gastos.service

import painel.common.paraCentavos
import painel.features.atualizacoes.service.diaDoLancamento
import painel.features.gastos.repository.LinhaConta
import painel.features.gastos.repository.LinhaDoBanco
import painel.infrastructure.ContaNoBanco
import painel.infrastructure.DadosDoBanco
import tools.jackson.databind.JsonNode
import java.time.LocalDate
import kotlin.math.abs

/** Função pura: as contas e o que passou por elas. Da corretora, só as transferências, que mostram o que foi guardado. */
fun lerLancamentos(dados: DadosDoBanco): Map<LinhaConta, List<LinhaDoBanco>> {
    val corretoras = dados.investimentos.filter { it.dados.path("type").asString("") in setOf("EQUITY", "ETF") }.map { it.instituicao }.toSet()
    return (dados.contas.map { it to false } + dados.cartoes.map { it to true }).associate { (c, cartao) ->
        val guarda = c.instituicao in corretoras
        val linhas = c.lancamentos.mapNotNull { lerLinha(it, c.dados.path("id").asString()) }
        lerConta(c, cartao, guarda) to if (guarda) linhas.filter { it.transferencia } else linhas
    }
}

private fun lerConta(c: ContaNoBanco, cartao: Boolean, guarda: Boolean): LinhaConta {
    val credito = c.dados.path("creditData")
    return LinhaConta(c.dados.path("id").asString(), c.instituicao, c.dados.path("name").asString("").ifEmpty { c.instituicao }, cartao, guarda,
        usado = if (cartao) paraCentavos(c.dados.path("balance").asDouble(0.0)) else null,
        limite = credito.path("creditLimit").takeIf { it.isNumber }?.asDouble()?.let(::paraCentavos),
        vencimento = credito.path("balanceDueDate").asString("").take(10).ifEmpty { null }?.let(LocalDate::parse))
}

private fun lerLinha(l: JsonNode, conta: String): LinhaDoBanco? {
    val id = l.path("id").asString("").ifEmpty { return null }
    // Numa compra em outra moeda, vale o valor na moeda da conta.
    val valor = l.path("amountInAccountCurrency").takeIf { it.isNumber } ?: l.path("amount").takeIf { it.isNumber && l.path("currencyCode").asString("BRL") == "BRL" } ?: return null
    val centavos = paraCentavos(abs(valor.asDouble()))
    // O sinal do valor muda entre conta e cartão. Quem diz a direção é o tipo.
    return LinhaDoBanco(id, conta, diaDoLancamento(l), l.path("description").asString("").trim().ifEmpty { "Sem descrição" }.take(300), if (l.path("type").asString("") == "CREDIT") centavos else -centavos,
        l.path("categoryId").asString(""), l.path("creditCardMetadata").path("totalInstallments").asInt(1).coerceAtLeast(1))
}
