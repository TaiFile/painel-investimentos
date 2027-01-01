package painel.integracao

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import painel.apoio.Integracao
import painel.mcp.Ferramentas
import painel.mcp.ServidorMcp
import tools.jackson.databind.JsonNode
import java.time.Instant
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/** As ferramentas do Claude. O protocolo pelo stdio é conferido no smoke e no e2e, com o programa de verdade. */
class McpTest : Integracao() {
    @Autowired lateinit var servidor: ServidorMcp
    @Autowired lateinit var fatias: List<Ferramentas>
    private val ferramentas get() = fatias.flatMap { it.lista() }

    private class Retorno(val erro: Boolean, val texto: String)
    private fun usar(nome: String, dados: Map<String, Any> = emptyMap()) = servidor.chamar(ferramentas.first { it.nome == nome }, json.valueToTree(dados)).let {
        Retorno(it.isError, (it.content().single() as io.modelcontextprotocol.spec.McpSchema.TextContent).text())
    }
    private fun Retorno.json(): JsonNode { assertFalse(erro, texto); return this@McpTest.json.readTree(texto) }

    @Test
    fun `oferece as ferramentas e avisa quais só leem`() {
        assertEquals(setOf("excluir_operacao", "listar_operacoes", "listar_proventos", "registrar_fechamento", "registrar_operacao", "registrar_provento", "ver_carteira"),
            ferramentas.map { it.nome }.toSet())
        assertEquals(setOf("listar_operacoes", "listar_proventos", "ver_carteira"), ferramentas.filter { it.soLe }.map { it.nome }.toSet())
        assertEquals(setOf("excluir_operacao", "registrar_fechamento"), ferramentas.filter { it.apaga }.map { it.nome }.toSet())
    }

    @Test
    fun `rotina diária - compra, fechamento e leitura da carteira`() {
        usar("registrar_operacao", compra).json()
        val f = usar("registrar_fechamento", mapOf("data" to "2026-01-06", "ibovespaPct" to 0.5,
            "cotacoes" to listOf(mapOf("ticker" to "TEST3", "preco" to 11, "precoAnterior" to 10)),
            "resumo" to mapOf("destaques" to listOf(mapOf("titulo" to "Teste", "texto" to "Subiu."))))).json()
        assertEquals(listOf(110.0, 10.0), listOf(f.path("valor").asDouble(), f.path("diaPct").asDouble()))
        usar("registrar_provento", mapOf("data" to "2026-01-06", "ticker" to "TEST3", "tipo" to "Dividendo", "valor" to 2)).json()
        val carteira = usar("ver_carteira").json()
        assertEquals(2.0, carteira.path("proventos").asDouble())
        assertEquals("""{"destaques":[{"titulo":"Teste","texto":"Subiu."}],"fiqueDeOlho":[],"fontes":[]}""", carteira.path("resumo").toString())
        assertFalse(carteira.has("historico"))
    }

    @Test
    fun `erros voltam como texto que o Claude pode explicar, sem gravar nada`() {
        usar("registrar_operacao", compra)
        fun erro(nome: String, dados: Map<String, Any>) = usar(nome, dados).let { assertTrue(it.erro); it.texto }
        assertContains(erro("registrar_operacao", compra), "Já existe")
        assertContains(erro("registrar_operacao", compra + ("tipo" to "venda") + ("quantidade" to 99)), "só havia 10 ")
        assertContains(erro("registrar_operacao", compra + ("quantidade" to -1)), "quantidade: ")
        assertContains(erro("registrar_operacao", compra - "data"), "data: ")
        assertContains(erro("registrar_fechamento", mapOf("data" to "2026-01-06", "cotacoes" to listOf(mapOf("ticker" to "NADA3", "preco" to 1)))), "NADA3")
        assertTrue(usar("ver_carteira").json().path("data").isNull)
        assertEquals(1, usar("listar_operacoes").json().size())
    }

    @Test
    fun `anota quando o Claude gravou, e não quando só leu ou errou`() {
        fun ultima() = ler("/atualizacoes").path("claude")
        usar("ver_carteira")
        usar("registrar_operacao", compra + ("quantidade" to -1))
        assertTrue(ultima().isNull)
        val antes = Instant.now().minusSeconds(60)
        val id = usar("registrar_operacao", compra).json().path("id").asInt()
        assertEquals("registrar_operacao", ultima().path("ferramenta").asString())
        assertTrue(Instant.parse(ultima().path("em").asString()) > antes)
        usar("excluir_operacao", mapOf("id" to id))
        assertEquals("excluir_operacao", ultima().path("ferramenta").asString())
    }

    @Test
    fun `exclui operação`() {
        val id = usar("registrar_operacao", compra).json().path("id").asInt()
        assertEquals(id, usar("excluir_operacao", mapOf("id" to id)).json().path("excluida").asInt())
        assertEquals(0, usar("listar_operacoes").json().size())
    }
}
