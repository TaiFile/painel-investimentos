package painel.apoio

import painel.common.ErroDePedido
import painel.infrastructure.Banco
import painel.infrastructure.ContaNoBanco
import painel.infrastructure.DadosDoBanco
import painel.infrastructure.InvestimentoNoBanco
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import java.time.LocalDate

private val json = JsonMapper()

/** Mesmo formato da Pluggy, com valores inventados. */
fun lancamento(id: String, descricao: String, valor: Double, data: String, tipo: String = if (valor < 0) "DEBIT" else "CREDIT", status: String = "POSTED", categoria: String = ""): JsonNode =
    json.readTree("""{"id":"$id","date":"${data}T03:00:00.000Z","description":"$descricao","amount":$valor,"currencyCode":"BRL","type":"$tipo","status":"$status","categoryId":"$categoria"}""")
fun contaFalsa(id: String, saldo: Double, vararg lancamentos: JsonNode, instituicao: String = "Banco Exemplo") =
    ContaNoBanco(instituicao, json.readTree("""{"id":"$id","type":"BANK","name":"$instituicao","balance":$saldo}"""), lancamentos.toList())
fun cartaoFalso(id: String, usado: Double, vararg lancamentos: JsonNode) = ContaNoBanco("Banco Exemplo", json.readTree(
    """{"id":"$id","type":"CREDIT","name":"Cartão","balance":$usado,"creditData":{"creditLimit":2000,"balanceDueDate":"2026-02-16T00:00:00.000Z"}}"""), lancamentos.toList())
fun tituloFalso(id: String, nome: String, saldo: Double, quantidade: Double, data: String, extra: String = "\"rate\":null,\"rateType\":null", tipo: String = "FIXED_INCOME", lancamentos: List<JsonNode>? = null) =
    InvestimentoNoBanco("Corretora Exemplo", json.readTree(
        """{"id":"$id","name":"$nome","type":"$tipo","balance":$saldo,"quantity":$quantidade,"date":"${data}T00:00:00.000Z","dueDate":"2031-03-01T00:00:00.000Z",$extra}"""), lancamentos)
fun compraDeTitulo(id: String, tipo: String, quantidade: Double, valor: Double, data: String): JsonNode =
    json.readTree("""{"id":"$id","type":"$tipo","date":"${data}T03:00:00.000Z","quantity":$quantidade,"amount":$valor}""")

fun ativoFalso(ticker: String, quantidade: Double, data: String, vararg negocios: JsonNode, tipo: String = "EQUITY", subtipo: String = "STOCK", emissor: String? = "EMPRESA EXEMPLO SA") =
    InvestimentoNoBanco("Corretora Exemplo", json.readTree("""{"id":"$ticker","code":"$ticker","name":"$ticker","type":"$tipo","subtype":"$subtipo","issuer":${emissor?.let { "\"$it\"" }},"balance":1,"quantity":$quantidade,"date":"$data"}"""), negocios.toList())

class BancoFalso : Banco {
    override var ligado = false
    var contas = listOf<ContaNoBanco>()
    var investimentos = listOf<InvestimentoNoBanco>()
    var cartoes = listOf<ContaNoBanco>()
    var erro: String? = null
    var leituras = 0
    fun recomecar() { ligado = false; contas = emptyList(); investimentos = emptyList(); cartoes = emptyList(); erro = null; leituras = 0 }
    override fun ler(desde: LocalDate): DadosDoBanco { leituras++; erro?.let { throw ErroDePedido(it) }; return DadosDoBanco(contas, investimentos, cartoes) }
}
