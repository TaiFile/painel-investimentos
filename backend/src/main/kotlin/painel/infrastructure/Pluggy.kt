package painel.infrastructure

import org.springframework.beans.factory.annotation.Autowired
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Component
import painel.common.ErroDePedido
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration
import java.time.LocalDate

/** [lancamentos] e [dados]: como a Pluggy devolve. */
data class ContaNoBanco(val instituicao: String, val dados: JsonNode, val lancamentos: List<JsonNode>)
/** [lancamentos]: compras e vendas, do Tesouro e da bolsa. null quando o banco não informa. */
data class InvestimentoNoBanco(val instituicao: String, val dados: JsonNode, val lancamentos: List<JsonNode>? = null)
data class DadosDoBanco(val contas: List<ContaNoBanco>, val investimentos: List<InvestimentoNoBanco>, val cartoes: List<ContaNoBanco> = emptyList())

/** As contas da pessoa. Lança [ErroDePedido] com um texto que ela entende. */
interface Banco {
    val ligado: Boolean
    fun ler(desde: LocalDate): DadosDoBanco
}

/**
 * Lê as contas conectadas no Pluggy Passport, com as chaves do .env. Só leitura.
 * Nada disto vai para o log. Quem chama guarda só o que o painel usa.
 */
@Component
class Pluggy(private val id: String, private val segredo: String, itens: String, private val json: JsonMapper, private val endereco: String) : Banco {
    @Autowired constructor(
        @Value("\${painel.pluggy.client-id}") id: String, @Value("\${painel.pluggy.client-secret}") segredo: String, @Value("\${painel.pluggy.itens}") itens: String, json: JsonMapper,
    ) : this(id.trim(), segredo.trim(), itens, json, "https://api.pluggy.ai")

    private val itens = itens.split(",").map { it.trim() }.filter { it.isNotEmpty() }
    private val cliente = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build()

    override val ligado get() = id.isNotEmpty() && segredo.isNotEmpty() && itens.isNotEmpty()

    override fun ler(desde: LocalDate): DadosDoBanco {
        if (itens.any { !UUID.matches(it) }) throw ErroDePedido("PLUGGY_ITENS deve ter o itemId de cada banco, separados por vírgula.")
        val chave = pedir("/auth", corpo = json.writeValueAsString(mapOf("clientId" to id, "clientSecret" to segredo))).path("apiKey").asString("")
        if (chave.isEmpty()) throw ErroDePedido(SEM_RESPOSTA)
        val contas = mutableListOf<ContaNoBanco>()
        val cartoes = mutableListOf<ContaNoBanco>()
        val investimentos = mutableListOf<InvestimentoNoBanco>()
        for (item in itens) {
            val doItem = lista(pedir("/accounts?itemId=$item", chave)).groupBy { it.path("type").asString("") }
            // "Mercado Pago (Conta Pré-paga)" vira "Mercado Pago".
            val instituicao = doItem["BANK"]?.firstOrNull()?.path("name")?.asString("")?.substringBefore(" (")?.trim().orEmpty().ifEmpty { "Banco" }
            fun ler(tipo: String) = doItem[tipo].orEmpty().map { ContaNoBanco(instituicao, it, lancamentos(it.path("id").asString(), desde, chave)) }
            contas += ler("BANK")
            cartoes += ler("CREDIT")
            val doItemInvestido = lista(pedir("/investments?itemId=$item&pageSize=500", chave))
            // Para uma conexão que o acesso não alcança, a Pluggy responde 200 com listas vazias. Seguir apagaria da tela o que já foi lido.
            if (doItem.isEmpty() && doItemInvestido.isEmpty()) throw ErroDePedido(
                "A Pluggy não devolveu nada da conexão ${item.take(8)}. No Passport, em Acesso via API, veja se ela está marcada e se o código é o mesmo de PLUGGY_ITENS.")
            investimentos += doItemInvestido.map { InvestimentoNoBanco(instituicao, it, if (it.path("subtype").asString("") == "TREASURY" || it.path("type").asString("") in DA_BOLSA) comprasEVendas(it.path("id").asString(), chave) else null) }
        }
        return DadosDoBanco(contas, investimentos, cartoes)
    }

    private fun lancamentos(conta: String, desde: LocalDate, chave: String): List<JsonNode> {
        val todos = mutableListOf<JsonNode>()
        var filtro = "?accountId=$conta&dateFrom=$desde"
        repeat(MAX_PAGINAS) {
            val r = pedir("/v2/transactions$filtro", chave)
            todos += lista(r)
            // Vem pronto, como "?accountId=...&after=...".
            filtro = r.path("next").takeIf { it.isString }?.asString()?.takeIf { it.startsWith("?") } ?: return todos
        }
        return todos
    }

    /** Se falhar, o resto da leitura continua, e a próxima tenta de novo. */
    private fun comprasEVendas(investimento: String, chave: String): List<JsonNode>? = try {
        val todas = mutableListOf<JsonNode>()
        for (pagina in 1..MAX_PAGINAS) {
            val r = pedir("/investments/$investimento/transactions?pageSize=500&page=$pagina", chave)
            todas += lista(r)
            if (pagina >= r.path("totalPages").asInt(1)) break
        }
        todas
    } catch (e: ErroDePedido) { null }

    private fun lista(r: JsonNode) = r.path("results").takeIf { it.isArray }?.toList() ?: throw ErroDePedido(SEM_RESPOSTA)

    private fun pedir(caminho: String, chave: String? = null, corpo: String? = null): JsonNode {
        val pedido = HttpRequest.newBuilder(URI(endereco + caminho)).timeout(Duration.ofSeconds(60)).header("Accept", "application/json").apply {
            chave?.let { header("X-API-KEY", it) }
            corpo?.let { header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(it)) }
        }.build()
        val r = try { cliente.send(pedido, HttpResponse.BodyHandlers.ofString()) } catch (e: Exception) { throw ErroDePedido(SEM_RESPOSTA) }
        return when (r.statusCode()) {
            in 200..299 -> try { json.readTree(r.body()) } catch (e: Exception) { throw ErroDePedido(SEM_RESPOSTA) }
            401, 403 -> throw ErroDePedido("A Pluggy recusou as chaves. Confira PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET no .env.")
            400, 404 -> throw ErroDePedido("A Pluggy não encontrou uma das contas. Confira PLUGGY_ITENS no .env.")
            else -> throw ErroDePedido(SEM_RESPOSTA)
        }
    }

    private companion object {
        const val MAX_PAGINAS = 20
        val DA_BOLSA = setOf("EQUITY", "ETF")
        const val SEM_RESPOSTA = "A Pluggy não respondeu como esperado."
        val UUID = Regex("[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}")
    }
}
