package painel.unit

import com.sun.net.httpserver.HttpServer
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Test
import painel.apoio.lancamento
import painel.common.ErroDePedido
import painel.features.atualizacoes.dto.RendimentoNoExtrato
import painel.features.atualizacoes.service.diaDoLancamento
import painel.features.atualizacoes.service.lerRendimento
import painel.features.proventos.dto.TipoProvento
import painel.infrastructure.Pluggy
import tools.jackson.databind.json.JsonMapper
import java.net.InetSocketAddress
import java.time.LocalDate
import java.util.concurrent.CopyOnWriteArrayList
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

private const val ITEM = "11111111-2222-3333-4444-555555555555"
private const val VAZIO = "99999999-2222-3333-4444-555555555555"

/** O cliente de verdade contra uma Pluggy de mentira, neste computador. */
class PluggyTest {
    private val json = JsonMapper()
    private val pedidos = CopyOnWriteArrayList<String>()
    private var status = 200
    private val respostas = mapOf(
        "/auth" to """{"apiKey":"chave"}""",
        "/accounts?itemId=$ITEM" to """{"results":[{"id":"c1","type":"BANK","name":"Banco X (Conta Pré-paga)","balance":5},{"id":"c2","type":"CREDIT","name":"Cartão"}]}""",
        "/v2/transactions?accountId=c2&dateFrom=2026-01-01" to """{"results":[{"id":"c"}],"next":null}""",
        "/v2/transactions?accountId=c1&dateFrom=2026-01-01" to """{"results":[{"id":"a"}],"next":"?accountId=c1&after=p2%3D"}""",
        "/v2/transactions?accountId=c1&after=p2%3D" to """{"results":[{"id":"b"}],"next":null}""",
        "/investments?itemId=$ITEM&pageSize=500" to """{"results":[{"id":"i1"},{"id":"t1","subtype":"TREASURY"},{"id":"t2","subtype":"TREASURY"},{"id":"a1","type":"EQUITY"}],"page":1,"totalPages":1}""",
        "/investments/t1/transactions?pageSize=500&page=1" to """{"results":[{"id":"x"}],"page":1,"totalPages":2}""", "/investments/t1/transactions?pageSize=500&page=2" to """{"results":[{"id":"y"}],"page":2,"totalPages":2}""", "/investments/a1/transactions?pageSize=500&page=1" to """{"results":[{"id":"z"}]}""",
        "/accounts?itemId=$VAZIO" to """{"results":[]}""", "/investments?itemId=$VAZIO&pageSize=500" to """{"results":[]}""")
    private val servidor = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply {
        createContext("/") { troca ->
            val caminho = troca.requestURI.toString()
            pedidos += "${troca.requestMethod} $caminho ${troca.requestHeaders.getFirst("X-API-KEY")} ${String(troca.requestBody.readBytes())}"
            val bytes = (respostas[caminho] ?: "{}").toByteArray()
            troca.sendResponseHeaders(status, bytes.size.toLong())
            troca.responseBody.write(bytes)
            troca.close()
        }
        start()
    }
    private fun pluggy(itens: String = " $ITEM , ") = Pluggy("meu-id", "segredo", itens, json, "http://127.0.0.1:${servidor.address.port}")
    private fun ler() = pluggy().ler(LocalDate.parse("2026-01-01"))

    @AfterEach fun desligar() = servidor.stop(0)

    @Test
    fun `entra, segue as páginas e separa o cartão da conta`() {
        val r = ler()
        assertEquals(listOf("a", "b"), r.contas.single().lancamentos.map { it.path("id").asString() })
        assertEquals("Banco X", r.contas.single().instituicao)
        assertEquals(listOf("c"), r.cartoes.single().lancamentos.map { it.path("id").asString() })
        // As compras e vendas do Tesouro e da bolsa. A do t2 falhou, e o resto continua.
        assertEquals(listOf("i1" to null, "t1" to listOf("x", "y"), "t2" to null, "a1" to listOf("z")), r.investimentos.map { it.dados.path("id").asString() to it.lancamentos?.map { l -> l.path("id").asString() } })
        assertEquals("""POST /auth null {"clientId":"meu-id","clientSecret":"segredo"}""", pedidos.first())
        assertTrue(pedidos.drop(1).all { it.startsWith("GET ") && " chave " in it && "segredo" !in it })
    }

    @Test
    fun `conexão que volta vazia é erro, e diz qual`() {
        val erro = assertFailsWith<ErroDePedido> { pluggy("$ITEM,$VAZIO").ler(LocalDate.parse("2026-01-01")) }.message!!
        assertContains(erro, "conexão 99999999.")
        assertContains(erro, "Acesso via API")
    }

    @Test
    fun `explica o que conferir, sem mostrar as chaves`() {
        status = 401
        val erro = assertFailsWith<ErroDePedido> { ler() }.message!!
        assertContains(erro, "recusou as chaves")
        assertFalse("segredo" in erro)
        status = 404
        assertContains(assertFailsWith<ErroDePedido> { ler() }.message!!, "PLUGGY_ITENS")
        status = 500
        assertContains(assertFailsWith<ErroDePedido> { ler() }.message!!, "não respondeu")
    }

    @Test
    fun `item que não é um código não vira endereço`() {
        assertContains(assertFailsWith<ErroDePedido> { pluggy("abc/../x").ler(LocalDate.parse("2026-01-01")) }.message!!, "itemId")
        assertEquals(0, pedidos.size)
    }

    @Test
    fun `só liga com as três informações`() {
        assertTrue(pluggy().ligado)
        assertFalse(pluggy(" ").ligado)
    }

    @Test
    fun `reconhece rendimento, dividendo e juros sobre capital`() {
        fun tipo(d: String) = lerRendimento(lancamento("x", d, 1.0, "2026-01-05"))?.tipo
        assertEquals(RendimentoNoExtrato("x", LocalDate.parse("2026-01-05"), "FICT11", TipoProvento.RENDIMENTO, 243),
            lerRendimento(lancamento("x", "RENDIMENTOS DE CLIENTES FICT11 S/              3", 2.43, "2026-01-05")))
        assertEquals(TipoProvento.DIVIDENDO, tipo("DIVIDENDOS DE CLIENTES EXMP3 S/ 12"))
        assertEquals(TipoProvento.JCP, tipo("JUROS S/ CAPITAL DE CLIENTES EXMP3 S/ 12"))
    }

    @Test
    fun `o resto do extrato é ignorado`() {
        val r = "RENDIMENTOS DE CLIENTES FICT11 S/ 3"
        assertNull(lerRendimento(lancamento("x", "Pix recebido de Fulano", 1.0, "2026-01-05")))
        assertNull(lerRendimento(lancamento("x", "Rendimentos", 1.0, "2026-01-05")))
        assertNull(lerRendimento(lancamento("x", "AMORTIZACAO DE CLIENTES FICT11 S/ 3", 1.0, "2026-01-05")))
        assertNull(lerRendimento(lancamento("x", r, -1.0, "2026-01-05")))
        assertNull(lerRendimento(lancamento("x", r, 1.0, "2026-01-05", status = "PENDING")))
    }

    @Test
    fun `o dia do lançamento é o do Brasil`() {
        fun dia(s: String) = "${diaDoLancamento(json.readTree("""{"date":"$s"}"""))}"
        assertEquals(listOf("2026-01-05", "2026-01-05", "2026-01-04"), listOf("2026-01-05T00:00:00.000Z", "2026-01-05T03:00:00.000Z", "2026-01-05T01:30:00.000Z").map(::dia))
    }
}
