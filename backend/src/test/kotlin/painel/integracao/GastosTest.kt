package painel.integracao

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import painel.apoio.Integracao
import painel.apoio.cartaoFalso
import painel.apoio.contaFalsa
import painel.apoio.lancamento
import painel.features.atualizacoes.service.AtualizacaoAutomatica
import java.time.Clock
import java.time.LocalDate
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class GastosTest : Integracao() {
    @Autowired lateinit var atualizacao: AtualizacaoAutomatica
    @Autowired lateinit var relogio: Clock
    private val hoje get() = LocalDate.now(relogio)

    @Test
    fun `sem as chaves, a página sabe que está desligada`() {
        val r = ler("/gastos")
        assertFalse(r.path("ligado").asBoolean())
        assertTrue(r.path("mes").isNull)
    }

    @Test
    fun `lê o banco, repete sem duplicar, aprende a categoria e guarda o limite`() {
        banco.ligado = true
        banco.contas = listOf(contaFalsa("c1", 500.0,
            lancamento("e", "Pix recebido FULANO", 1000.0, "$hoje", categoria = "04000000"), lancamento("p", "Pagamento Padaria X", -30.0, "$hoje", categoria = "05000000")))
        banco.cartoes = listOf(cartaoFalso("k1", 250.0, lancamento("k", "PADARIA X", 20.0, "$hoje", tipo = "DEBIT", status = "PENDING", categoria = "08000000")))
        repeat(2) { atualizacao.rodar(aoLigar = true) }
        val mes = "$hoje".take(7)
        ler("/gastos?mes=$mes").let {
            assertEquals(listOf(1000.0, 50.0, 950.0), listOf("entrou", "gastou", "sobrou").map { c -> it.path("mes").path(c).asDouble() })
            assertEquals(listOf("Compras"), it.path("categorias").toList().map { c -> c.path("categoria").asString() }, "o cartão empresta a categoria ao mesmo lugar na conta")
            assertEquals(listOf(250.0, 2000.0), it.path("cartoes").path(0).let { c -> listOf(c.path("usado").asDouble(), c.path("limite").asDouble()) })
        }

        assertEquals(204, chamar("POST", "/gastos/categorias", mapOf("lancamento" to "p", "categoria" to "Mercado")).status)
        assertEquals(204, chamar("POST", "/gastos/limites", mapOf("categoria" to "Mercado", "valor" to 40)).status)
        // A compra pendente voltou com outro código, e a escolha continua valendo para o lugar.
        banco.cartoes = listOf(cartaoFalso("k1", 250.0, lancamento("k2", "PADARIA X", 20.0, "$hoje", tipo = "DEBIT", categoria = "08000000")))
        atualizacao.rodar(aoLigar = true)
        ler("/gastos").path("categorias").toList().single().let {
            assertEquals(listOf("Mercado", "50.0", "40.0"), listOf("categoria", "valor", "limite").map { c -> it.path(c).asString() })
        }

        assertEquals(204, chamar("POST", "/gastos/limites", mapOf("categoria" to "Mercado", "valor" to null)).status)
        assertTrue(ler("/gastos").path("categorias").path(0).path("limite").isNull)
        for ((rota, corpo) in listOf(
            "/gastos/categorias" to mapOf("lancamento" to "nada", "categoria" to "Mercado"), "/gastos/categorias" to mapOf("lancamento" to "p", "categoria" to "Inventada"),
            "/gastos/limites" to mapOf("categoria" to "Mercado", "valor" to -1),
        )) assertEquals(400, chamar("POST", rota, corpo).status, "$corpo")
        assertEquals(400, chamar("GET", "/gastos?mes=errado").status)
    }
}
